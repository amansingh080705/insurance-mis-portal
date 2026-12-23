import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import StaticApp from './StaticApp';
import './styles/global.css';

const RootApp =
  import.meta.env.BASE_URL === '/insurance-mis-portal/' ? StaticApp : App;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootApp />
  </React.StrictMode>
);
