// Entry point: load the KayKit models first, then start the farm.
import { loadKit } from './kit';

const btn = document.getElementById('ovBtn') as HTMLButtonElement;
btn.disabled = true;
btn.textContent = 'Loading the farm';
// The x_* packs hold the finds, new buildings and props (see tools/models-library.json).
loadKit('models/', f => { btn.textContent = `Loading the farm ${Math.round(f * 100)}%`; }, ['x_forest', 'x_halloween', 'x_village', 'x_bag1', 'x_bag2', 'x_tools', 'x_resource', 'x_holiday', 'x_board', 'x_furniture', 'x_kitchen'])
  .then(() => import('./farm'))
  .catch(err => {
    console.error(err);
    btn.textContent = 'The farm could not load';
    const p = document.createElement('p');
    p.textContent = 'Some game files did not download. Check your connection and reload the page.';
    btn.parentElement!.before(p);
  });
