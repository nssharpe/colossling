import { make } from './maker.js';
onmessage = ({ data }) => {
  let parts = null;
  try {
    parts = make(data.job);
  } catch {
    /* one sound less */
  }
  postMessage({ key: data.key, parts }, parts ? parts.map((p) => p.buffer) : []);
};
