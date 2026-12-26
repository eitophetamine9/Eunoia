import { getAsset, renderPlaceholderSvg } from "../assets/manifest.ts";
import type { SfxPlayer } from "../audio/sfx.ts";
import { escapeHtml } from "../utils/sanitize.ts";
import type { DialogueChoice, DialoguePage, DialogueScript } from "../world/dialogue.ts";

export interface DialogueBoxOptions {
  host: HTMLElement;
  sfx: SfxPlayer;
  reducedMotion: boolean;
  onAction: (choice: DialogueChoice, page: DialoguePage) => DialogueScript | null;
  onVisibilityChange?: (open: boolean) => void;
}

const CHAR_INTERVAL_MS = 22;

export class DialogueBoxController {
  private readonly host: HTMLElement;
  private readonly sfx: SfxPlayer;
  private readonly reducedMotion: boolean;
  private readonly onAction: (choice: DialogueChoice, page: DialoguePage) => DialogueScript | null;
  private readonly onVisibilityChange?: (open: boolean) => void;

  private pages: DialoguePage[] = [];
  private pageIndex = 0;
  private revealedCount = 0;
  private selectedChoiceIndex = 0;
  private open = false;
  private timerId: number | null = null;

  constructor(options: DialogueBoxOptions) {
    this.host = options.host;
    this.sfx = options.sfx;
    this.reducedMotion = options.reducedMotion;
    this.onAction = options.onAction;
    this.onVisibilityChange = options.onVisibilityChange;
  }

  isOpen(): boolean {
    return this.open;
  }

  openScript(script: DialogueScript): void {
    if (script.pages.length === 0) {
      return;
    }
    this.clearTimer();
    this.pages = script.pages.slice();
    this.pageIndex = 0;
    this.selectedChoiceIndex = 0;
    this.open = true;
    this.onVisibilityChange?.(true);
    this.startPageTyping();
  }

  close(): void {
    if (!this.open) {
      return;
    }
    this.clearTimer();
    this.open = false;
    this.pages = [];
    this.pageIndex = 0;
    this.revealedCount = 0;
    this.selectedChoiceIndex = 0;
    this.host.innerHTML = "";
    this.host.classList.add("hidden");
    this.onVisibilityChange?.(false);
  }

  destroy(): void {
    this.clearTimer();
    this.open = false;
    this.host.innerHTML = "";
    this.host.classList.add("hidden");
  }

  handleKeyDown(e: KeyboardEvent): boolean {
    if (!this.open) {
      return false;
    }
    const code = e.code;
    const page = this.currentPage();
    if (!page) {
      return false;
    }

    if (code === "Escape") {
      e.preventDefault();
      this.close();
      return true;
    }

    const choices = page.choices ?? [];
    const typingDone = this.revealedCount >= page.text.length;

    if (typingDone && choices.length > 0) {
      if (code === "ArrowUp" || code === "KeyW") {
        e.preventDefault();
        this.selectedChoiceIndex = (this.selectedChoiceIndex - 1 + choices.length) % choices.length;
        this.sfx.play("uiSelect");
        this.render();
        return true;
      }
      if (code === "ArrowDown" || code === "KeyS") {
        e.preventDefault();
        this.selectedChoiceIndex = (this.selectedChoiceIndex + 1) % choices.length;
        this.sfx.play("uiSelect");
        this.render();
        return true;
      }
    }

    if (code === "Space" || code === "Enter" || code === "KeyE") {
      e.preventDefault();
      this.advanceOrConfirm();
      return true;
    }

    return true;
  }

  private currentPage(): DialoguePage | null {
    return this.pages[this.pageIndex] ?? null;
  }

  private clearTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private startPageTyping(): void {
    this.clearTimer();
    const page = this.currentPage();
    if (!page) {
      this.close();
      return;
    }
    this.selectedChoiceIndex = 0;

    if (this.reducedMotion) {
      this.revealedCount = page.text.length;
      this.render();
      return;
    }

    this.revealedCount = 0;
    this.render();

    this.timerId = window.setInterval(() => {
      const active = this.currentPage();
      if (!active) {
        this.clearTimer();
        return;
      }
      this.revealedCount = Math.min(active.text.length, this.revealedCount + 1);
      const ch = active.text.charAt(this.revealedCount - 1);
      if (ch && ch !== " " && this.revealedCount % 2 === 1) {
        this.sfx.playVoiceBlip(active.voice, this.revealedCount);
      }
      this.updateTextOnly();
      if (this.revealedCount >= active.text.length) {
        this.clearTimer();
        this.render();
      }
    }, CHAR_INTERVAL_MS);
  }

  private advanceOrConfirm(): void {
    const page = this.currentPage();
    if (!page) {
      this.close();
      return;
    }
    if (this.revealedCount < page.text.length) {
      this.clearTimer();
      this.revealedCount = page.text.length;
      this.render();
      return;
    }

    const choices = page.choices ?? [];
    if (choices.length > 0) {
      const chosen = choices[this.selectedChoiceIndex] ?? choices[0];
      if (chosen) {
        this.chooseOption(chosen);
      }
      return;
    }

    if (this.pageIndex + 1 < this.pages.length) {
      this.pageIndex += 1;
      this.sfx.play("uiSelect");
      this.startPageTyping();
      return;
    }

    this.close();
  }

  private chooseOption(choice: DialogueChoice): void {
    const page = this.currentPage();
    if (!page) {
      this.close();
      return;
    }
    this.sfx.play("uiSelect");

    if (choice.action === "close") {
      this.close();
      return;
    }

    if (choice.followUpPages && choice.followUpPages.length > 0) {
      this.openScript({
        id: `branch_${choice.id}`,
        pages: choice.followUpPages
      });
      return;
    }

    const followUp = this.onAction(choice, page);
    if (followUp && followUp.pages.length > 0) {
      this.openScript(followUp);
      return;
    }
    this.close();
  }

  private updateTextOnly(): void {
    const page = this.currentPage();
    const textEl = this.host.querySelector<HTMLElement>("[data-dialogue-text]");
    if (page && textEl) {
      textEl.textContent = page.text.slice(0, this.revealedCount);
    }
  }

  private render(): void {
    const page = this.currentPage();
    if (!this.open || !page) {
      this.host.classList.add("hidden");
      return;
    }

    const portraitAsset = page.assetId ? getAsset(page.assetId) : undefined;
    const typingDone = this.revealedCount >= page.text.length;
    const choices = page.choices ?? [];
    const visibleText = page.text.slice(0, this.revealedCount);
    const hasNextPage = this.pageIndex + 1 < this.pages.length;

    this.host.classList.remove("hidden");
    this.host.innerHTML = `
      <div
        role="dialog"
        aria-modal="false"
        aria-label="${escapeHtml(page.speaker)} dialogue"
        class="pointer-events-auto mx-auto w-full max-w-2xl border-2 border-[#ece3d1] bg-[#08080a]/96 p-1 shadow-2xl shadow-black/90"
      >
        <div class="border border-[#3a342a] bg-[#0a0a0d] p-4 sm:p-5">
          <div class="flex items-start gap-4">
            ${
              portraitAsset
                ? `<div class="flex h-16 w-16 shrink-0 items-center justify-center border border-[#4a3e28] bg-[#08080a] p-1.5 sm:h-20 sm:w-20">
                    ${renderPlaceholderSvg(portraitAsset, 54)}
                  </div>`
                : ""
            }

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#24221e] pb-2">
                <div class="flex flex-wrap items-baseline gap-2.5">
                  <span class="font-serif text-sm font-bold tracking-wide text-[#f3ecdd] sm:text-base">
                    ${escapeHtml(page.speaker)}
                  </span>
                  <span class="font-mono text-[10px] uppercase tracking-[0.2em] text-[#c9963b]">
                    ${escapeHtml(page.role)}
                  </span>
                </div>
                ${
                  this.pages.length > 1
                    ? `<span class="font-mono text-[10px] text-[#7c7568]">${this.pageIndex + 1} / ${this.pages.length}</span>`
                    : ""
                }
              </div>

              <div
                data-dialogue-advance
                class="mt-3 min-h-[3.75rem] cursor-pointer text-sm leading-relaxed text-[#ece3d1] sm:text-[15px]"
              >
                <span class="mr-1.5 font-mono font-bold text-[#c9963b]" aria-hidden="true">*</span><span data-dialogue-text class="font-mono tracking-[0.01em]">${escapeHtml(visibleText)}</span>${
                  !typingDone
                    ? `<span class="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#c9963b] align-middle"></span>`
                    : ""
                }
              </div>

              ${
                typingDone && choices.length > 0
                  ? `<div class="mt-4 space-y-1.5 border-t border-[#24221e] pt-3" role="listbox" aria-label="Dialogue choices">
                      ${choices
                        .map((choice, idx) => {
                          const selected = idx === this.selectedChoiceIndex;
                          return `
                            <button
                              type="button"
                              role="option"
                              aria-selected="${selected}"
                              data-dialogue-choice="${idx}"
                              class="flex w-full items-center justify-between gap-3 border px-3 py-2 text-left text-xs transition sm:text-sm ${
                                selected
                                  ? "border-[#c9963b] bg-[#c9963b]/15 text-[#f3ecdd]"
                                  : "border-[#24221e] bg-[#08080a] text-[#a8a090] hover:border-[#4a4133] hover:text-[#ece3d1]"
                              }"
                            >
                              <span class="flex items-center gap-2 font-mono">
                                <span class="${selected ? "text-[#f0cf88]" : "text-transparent"}" aria-hidden="true">&#9670;</span>
                                <span>${escapeHtml(choice.label)}</span>
                              </span>
                              ${
                                choice.hint
                                  ? `<span class="shrink-0 border border-[#3a342a] bg-[#14110b] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#f0cf88]">${escapeHtml(choice.hint)}</span>`
                                  : ""
                              }
                            </button>`;
                        })
                        .join("")}
                    </div>`
                  : typingDone
                    ? `<div class="mt-3 flex items-center justify-between border-t border-[#24221e] pt-2.5">
                        <span class="font-mono text-[10px] text-[#726b5e]">Esc to close</span>
                        <button
                          type="button"
                          data-dialogue-continue
                          class="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#f0cf88] transition hover:text-[#ece3d1]"
                        >
                          ${hasNextPage ? "Continue [Space / E] &#9660;" : "Close [Space / E] &#9670;"}
                        </button>
                      </div>`
                    : `<div class="mt-3 flex justify-end border-t border-[#24221e] pt-2">
                        <button
                          type="button"
                          data-dialogue-skip
                          class="font-mono text-[10px] uppercase tracking-[0.16em] text-[#7c7568] transition hover:text-[#ece3d1]"
                        >
                          Click or press Space to reveal
                        </button>
                      </div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    this.host.querySelector("[data-dialogue-advance]")?.addEventListener("click", () => {
      if (this.revealedCount < page.text.length || choices.length === 0) {
        this.advanceOrConfirm();
      }
    });
    this.host.querySelector("[data-dialogue-continue]")?.addEventListener("click", () => {
      this.advanceOrConfirm();
    });
    this.host.querySelector("[data-dialogue-skip]")?.addEventListener("click", () => {
      this.advanceOrConfirm();
    });

    this.host.querySelectorAll<HTMLButtonElement>("[data-dialogue-choice]").forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        const idx = Number(btn.dataset.dialogueChoice);
        if (Number.isInteger(idx) && idx !== this.selectedChoiceIndex) {
          this.selectedChoiceIndex = idx;
          this.render();
        }
      });
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.dialogueChoice);
        const picked = choices[idx];
        if (picked) {
          this.chooseOption(picked);
        }
      });
    });
  }
}
