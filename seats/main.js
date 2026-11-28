import './app.js';
import { renderNavShell } from '../src/components/NavShell.js';
renderNavShell(document.getElementById('iv-nav-root'), { activeTab: 'seats', isSeatsPage: true });
