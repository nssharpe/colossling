import { make } from './maker.js';
onmessage = ({ data }) => { const parts = make(data.job); postMessage({ key: data.key, parts }, parts.map((p) => p.buffer)); };
