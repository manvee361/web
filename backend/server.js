const express = require('express');
const bodyParser = require('body-parser');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));

// MySQL connection config via env vars
const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || '';
const DB_NAME = process.env.DB_NAME || 'notepad_app_db';

let pool;
async function initDb(){
  pool = mysql.createPool({ host: DB_HOST, user: DB_USER, password: DB_PASS, waitForConnections: true, connectionLimit: 10 });
  // create database if not exists
  await pool.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\``);
  await pool.query(`USE \`${DB_NAME}\``);
  // create table
  await pool.query(`CREATE TABLE IF NOT EXISTS entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    text_content LONGTEXT,
    image_base64 LONGTEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);
}

app.post('/api/save', async (req, res) => {
  try{
    const { text, image } = req.body || {};
    if (!text && !image) return res.status(400).json({ error: 'Nothing to save' });
    const [result] = await pool.query('INSERT INTO entries (text_content, image_base64) VALUES (?,?)', [text || null, image || null]);
    res.json({ id: result.insertId });
  }catch(err){
    console.error(err); res.status(500).json({ error: err.message });
  }
});

app.get('/api/list', async (req, res) => {
  try{
    const [rows] = await pool.query('SELECT id, text_content, created_at FROM entries ORDER BY created_at DESC');
    res.json(rows);
  }catch(err){ console.error(err); res.status(500).json({ error: err.message }); }
});

app.get('/api/item/:id', async (req, res) => {
  try{
    const [rows] = await pool.query('SELECT * FROM entries WHERE id = ?', [req.params.id]);
    if (!rows || rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  }catch(err){ console.error(err); res.status(500).json({ error: err.message }); }
});

app.listen(PORT, async () => {
  try{ await initDb(); console.log('DB initialized'); }catch(e){ console.error('DB init error', e); }
  console.log(`Server started on http://localhost:${PORT}`);
});
