import { createApp } from './app';

const port = parseInt(process.env.API_PORT || '3002', 10);
const app = createApp();

app.listen(port, () => {
  console.log(`Forge API running on http://localhost:${port}`);
});
