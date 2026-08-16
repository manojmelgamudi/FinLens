function isHorizontalScrollable(element) {
  while (element && element !== document.body) {
    const overflowX = window.getComputedStyle(element).overflowX;
    if (overflowX === 'auto' || overflowX === 'scroll') return true;
    element = element.parentElement;
  }
  return false;
}
