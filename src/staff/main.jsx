/* Klinik VN Medic - staff page: sign in, see one day's bookings per doctor, move, cancel, block or add them, find a
   booking, keep the closed dates. Admins also manage the staff list through the staff-admin Edge Function.
   Patient details and emails only ever reach the page as text. */
import './staff.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';

createRoot(document.getElementById('staff-root')).render(<App />);
