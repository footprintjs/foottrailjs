import { createActions, createTrail } from 'foottrailjs';

// A chart with bars to click on. It knows nothing of FootTrail.
const clicked: string[] = [];
let tell = () => {};
const chart = {
  click: (region: string) => (clicked.push(region), tell()),
  news: () => clicked.splice(0),
  onNews: (hear: () => void) => (tell = hear),
};

// The app joins the two.
const trail = createTrail({ start: { region: 'all' } });
const list = createActions(trail);
const { heard } = list.listen(() => {
  for (const region of chart.news()) list.begin('pick-region', { by: 'user', reads: [] }).done({ region });
});
chart.onNews(heard);

chart.click('North');
for (const { id, by, changed } of trail.steps()) console.log(id, by.kind, changed);
console.log(trail.state());
