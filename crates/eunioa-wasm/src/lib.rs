use eunioa_core::{assets::RAW_MANIFEST_JSON, engine_info};
use std::alloc::{alloc as std_alloc, dealloc as std_dealloc, Layout};
use std::sync::OnceLock;

static ENGINE_INFO_JSON: OnceLock<String> = OnceLock::new();

fn cached_engine_info() -> &'static str {
    ENGINE_INFO_JSON.get_or_init(|| {
        serde_json::to_string(&engine_info()).expect("engine info serialization must succeed")
    })
}

#[no_mangle]
pub extern "C" fn alloc(len: usize) -> *mut u8 {
    if len == 0 {
        return std::ptr::null_mut();
    }
    let layout = Layout::from_size_align(len, 1).expect("valid layout");
    unsafe { std_alloc(layout) }
}

#[no_mangle]
pub extern "C" fn dealloc(ptr: *mut u8, len: usize) {
    if ptr.is_null() || len == 0 {
        return;
    }
    let layout = Layout::from_size_align(len, 1).expect("valid layout");
    unsafe { std_dealloc(ptr, layout) }
}

#[no_mangle]
pub extern "C" fn engine_info_ptr() -> *const u8 {
    cached_engine_info().as_ptr()
}

#[no_mangle]
pub extern "C" fn engine_info_len() -> usize {
    cached_engine_info().len()
}

#[no_mangle]
pub extern "C" fn manifest_ptr() -> *const u8 {
    RAW_MANIFEST_JSON.as_ptr()
}

#[no_mangle]
pub extern "C" fn manifest_len() -> usize {
    RAW_MANIFEST_JSON.len()
}
