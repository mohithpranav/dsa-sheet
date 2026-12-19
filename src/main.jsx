import {createRoot} from 'react-dom/client';
import './styles.css';
import App from './App.jsx';

// Not wrapped in <StrictMode>: the WebGL engine owns a canvas + GPU resources
// and is created exactly once per mount.
createRoot(document.getElementById('root')).render(<App/>);
