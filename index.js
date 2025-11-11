const express = require('express');
const path = require('path');
const crypto = require('crypto');
const mysql = require('mysql2/promise');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- 2. Buat Connection Pool MySQL (DENGAN PERBAIKAN) ---
const pool = mysql.createPool({
    host: 'localhost',
    port: 3307, // <-- PERBAIKAN 1: Port Anda 3307, bukan 3306
    user: 'root',
    password: 'irsyadicad123', // Password Anda
    database: 'api_keys',     // PERBAIKAN 2: Database Anda 'api_keys'
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Cek koneksi (dengan logging error penuh)
pool.getConnection()
    .then(conn => {
        console.log('🎉 Berhasil terhubung ke database MySQL!');
        conn.release();
    })
    .catch(err => {
        // Ini akan menampilkan error jika password salah atau server mati
        console.error('❌ Gagal terhubung ke database:', err);
    });
// ------------------------------------

// --- PERBAIKAN 3: Menambahkan LOG untuk masalah "Layar Putih" ---
app.get('/', (req, res) => {
  const filePath = path.join(__dirname, 'public', 'index.html');
  
  // LOG 1: Cek apakah rute ini dipanggil
  console.log(`[${new Date().toLocaleTimeString()}] Rute "/" diakses. Mencoba mengirim file: ${filePath}`); 

  res.sendFile(filePath, (err) => {
    if (err) {
      // LOG 2: Tampilkan error jika GAGAL kirim file
      console.error('❌ Gagal mengirim file HTML:', err);
      res.status(500).send('Gagal mengirim file: ' + err.message);
    } else {
      // LOG 3: Tampilkan jika BERHASIL
      console.log('✅ Berhasil mengirim file HTML.');
    }
  });
});
// ------------------------------------


// --- Rute /generate (Sudah Benar) ---
app.post('/generate', async (req, res) => {
    
    const { keyName, scopes, expiration } = req.body;
    const expirationDate = expiration ? new Date(expiration) : null;
    
    try {
        // A. Generate Kunci
        const prefix = 'sk-';
        const raw = crypto.randomBytes(32);
        const key = prefix + raw.toString('base64url');

        // B. Simpan ke Database (Tabel 'api_keys')
        const sql = `
            INSERT INTO api_keys (key_name, api_key, scopes, expiration_date) 
            VALUES (?, ?, ?, ?)
        `;
        
        await pool.execute(sql, [
            keyName, 
            key, 
            JSON.stringify(scopes),
            expirationDate
        ]);
        
        console.log(`[${new Date().toLocaleTimeString()}] Berhasil menyimpan kunci untuk: ${keyName}`);

        // C. Kirim kunci ke frontend
        res.json({ success: true, apiKey: key });

    } catch (error) {
        console.error('Gagal men-generate atau menyimpan kunci:', error);
        res.status(500).json({ success: false, message: 'Gagal di server' });
    }
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});