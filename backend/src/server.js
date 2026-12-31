require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { login, requireAuth } = require('./middleware/auth');
const { signUpload } = require('./media');

const app = express();

app.use(cors({
  origin: [
    'http://localhost:3000',
    'https://www.jwylie.dev',
    'https://jwylie.dev',
    'https://jwwylie1.github.io'
  ]
}));
app.use(express.json({ limit: '1mb' }));

app.post('/api/login', login);
app.post('/api/uploads/sign', requireAuth, signUpload);
app.use('/api/memories', requireAuth, require('./routes/memories'));
app.use('/api/restaurants', requireAuth, require('./routes/restaurants'));

app.get('/api/health', (_, res) => res.json({ ok: true }));

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    const port = process.env.PORT || 5000;
    app.listen(port, () => console.log(`Server running on port ${port}`));
  })
  .catch(err => {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
  });
