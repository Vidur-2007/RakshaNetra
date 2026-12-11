// Placeholder — owned by Laptop C (docs/SPEC_C_MEDIA.md §7).
import { BRAND } from '@akshi/contracts';

document.title = BRAND.name;
const heading = document.getElementById('name');
if (heading) heading.textContent = BRAND.name;
