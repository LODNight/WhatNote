import { mount } from 'svelte';
import './styles/notebook.css';
import App from './App.svelte';

mount(App, {
  target: document.getElementById('app')!
});
