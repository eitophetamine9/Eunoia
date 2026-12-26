use std::collections::BTreeMap;

pub fn crc32_ieee(bytes: &[u8]) -> u32 {
    let mut crc: u32 = 0xffff_ffff;
    for &b in bytes {
        crc ^= b as u32;
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xedb8_8320 & mask);
        }
    }
    !crc
}

pub fn compress_explored_tiles(tiles: &[String]) -> String {
    let mut rows: BTreeMap<i32, Vec<i32>> = BTreeMap::new();
    for entry in tiles {
        let Some((xs, ys)) = entry.split_once(',') else {
            continue;
        };
        if let (Ok(x), Ok(y)) = (xs.trim().parse::<i32>(), ys.trim().parse::<i32>()) {
            rows.entry(y).or_default().push(x);
        }
    }

    let mut body_parts = Vec::with_capacity(rows.len());
    for (y, mut xs) in rows {
        xs.sort_unstable();
        xs.dedup();
        let mut runs = Vec::new();
        let mut i = 0;
        while i < xs.len() {
            let start = xs[i];
            let mut end = start;
            while i + 1 < xs.len() && xs[i + 1] == end + 1 {
                i += 1;
                end = xs[i];
            }
            if start == end {
                runs.push(format!("{start}"));
            } else {
                runs.push(format!("{start}..{end}"));
            }
            i += 1;
        }
        body_parts.push(format!("{y}:{}", runs.join(",")));
    }

    let body = body_parts.join(";");
    let checksum = crc32_ieee(body.as_bytes());
    format!("e1:{checksum:08x}:{body}")
}

pub fn decompress_explored_tiles(payload: &str) -> Result<Vec<String>, &'static str> {
    let Some(rest) = payload.strip_prefix("e1:") else {
        return Err("invalid_codec_header");
    };
    let Some((crc_hex, body)) = rest.split_once(':') else {
        return Err("invalid_codec_format");
    };
    let expected_crc = u32::from_str_radix(crc_hex, 16).map_err(|_| "invalid_checksum_hex")?;
    let actual_crc = crc32_ieee(body.as_bytes());
    if expected_crc != actual_crc {
        return Err("checksum_mismatch");
    }

    if body.is_empty() {
        return Ok(Vec::new());
    }

    let mut out = Vec::new();
    for row_str in body.split(';') {
        let Some((y_str, runs_str)) = row_str.split_once(':') else {
            return Err("invalid_row_entry");
        };
        let y: i32 = y_str.parse().map_err(|_| "invalid_row_coord")?;
        for run in runs_str.split(',') {
            if let Some((start_s, end_s)) = run.split_once("..") {
                let start: i32 = start_s.parse().map_err(|_| "invalid_run_start")?;
                let end: i32 = end_s.parse().map_err(|_| "invalid_run_end")?;
                if end < start || (end - start) > 2048 {
                    return Err("invalid_run_bounds");
                }
                for x in start..=end {
                    out.push(format!("{x},{y}"));
                }
            } else {
                let x: i32 = run.parse().map_err(|_| "invalid_x_coord")?;
                out.push(format!("{x},{y}"));
            }
        }
    }

    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compresses_round_trips_and_detects_tampering() {
        let mut tiles = Vec::new();
        for y in -5..=5 {
            for x in -8..=8 {
                tiles.push(format!("{x},{y}"));
            }
        }
        let raw_len: usize = tiles.iter().map(|s| s.len() + 3).sum();
        let encoded = compress_explored_tiles(&tiles);
        assert!(encoded.len() < raw_len / 4);

        let decoded = decompress_explored_tiles(&encoded).expect("valid decode");
        assert_eq!(decoded.len(), tiles.len());
        assert!(decoded.contains(&"-8,-5".to_string()));
        assert!(decoded.contains(&"8,5".to_string()));

        let tampered = format!("{encoded};99:1");
        assert_eq!(decompress_explored_tiles(&tampered), Err("checksum_mismatch"));
    }
}
