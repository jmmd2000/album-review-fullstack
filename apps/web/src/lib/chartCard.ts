/** The card's width, from AlbumHoverCard.module.css */
const CARD_WIDTH = 300;

/** The space between the card and its point */
const CARD_GAP = 12;

/** Where an album's card goes over a chart, from the chart's left and top edges */
export interface CardPlace {
  left: number;
  top: number;
}

/** Places a card above its point, centred on it where the chart has room. */
export function placeCard(chart: HTMLElement, point: HTMLElement): CardPlace {
  const chartBox = chart.getBoundingClientRect();
  const pointBox = point.getBoundingClientRect();
  const centred = pointBox.left - chartBox.left + pointBox.width / 2 - CARD_WIDTH / 2;
  return { left: Math.max(0, Math.min(centred, chartBox.width - CARD_WIDTH)), top: pointBox.top - chartBox.top - CARD_GAP };
}
