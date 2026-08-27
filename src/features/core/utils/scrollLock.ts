let scrollLockCount = 0;
let originalOverflow = "";
let originalTouchAction = "";

export function lockScroll() {
  scrollLockCount += 1;

  if (scrollLockCount === 1) {
    originalOverflow = document.body.style.overflow;
    originalTouchAction = document.body.style.touchAction;
    
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    document.body.classList.add("finlens-scroll-locked");
  }
}

export function unlockScroll() {
  scrollLockCount = Math.max(0, scrollLockCount - 1);

  if (scrollLockCount === 0) {
    document.body.style.overflow = originalOverflow;
    document.body.style.touchAction = originalTouchAction;
    document.body.classList.remove("finlens-scroll-locked");
  }
}
