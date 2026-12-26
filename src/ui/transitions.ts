export function runScreenTransition(root: HTMLElement, renderFn: () => void): void {
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

  if (reducedMotion || typeof document === "undefined") {
    renderFn();
    return;
  }

  if (typeof document.startViewTransition === "function") {
    document.startViewTransition(() => {
      renderFn();
    });
    return;
  }

  root.classList.remove("eunioa-screen-enter");
  renderFn();
  void root.offsetWidth;
  root.classList.add("eunioa-screen-enter");
}
