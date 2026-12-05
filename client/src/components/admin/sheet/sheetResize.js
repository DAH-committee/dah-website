// 모바일 확대 비율에서도 실제 터치 폭이 44px 이상이 되게 한다.
export const minColumnWidth = (mobile, zoom) => mobile ? Math.max(48, Math.ceil(4400 / zoom)) : 48
export const resizeColumnWidth = (startWidth, startX, clientX, zoom, minimum = 48) =>
  Math.min(800, Math.max(minimum, Math.round(startWidth + (clientX - startX) / (zoom / 100))))
