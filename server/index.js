const express = require('express');
const cors = require('cors');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const http = require('http');
const socketIo = require('socket.io');
const vrProcessor = require('./services/vrProcessor');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Create uploads directory if it doesn't exist
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Database setup
const db = new sqlite3.Database('database.sqlite');

// Initialize database tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id)
  )`);

  // Add VR columns if they don't exist
  db.run(`ALTER TABLE videos ADD COLUMN vr_processed BOOLEAN DEFAULT FALSE`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error adding vr_processed column:', err);
    }
  });

  db.run(`ALTER TABLE videos ADD COLUMN vr_file_path TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error adding vr_file_path column:', err);
    }
  });

  db.run(`ALTER TABLE videos ADD COLUMN vr_thumbnail_path TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error adding vr_thumbnail_path column:', err);
    }
  });

  db.run(`ALTER TABLE videos ADD COLUMN processing_status TEXT DEFAULT 'pending'`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error adding processing_status column:', err);
    }
  });

  db.run(`ALTER TABLE videos ADD COLUMN vr_metadata TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column name')) {
      console.error('Error adding vr_metadata column:', err);
    }
  });
});

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueName = uuidv4() + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/flv', 'video/webm'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only video files are allowed'), false);
    }
  }
});

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Routes

// Register
app.post('/api/register', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Check if user already exists
    db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (user) {
        return res.status(400).json({ error: 'Username already exists' });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Insert new user
      db.run('INSERT INTO users (username, password) VALUES (?, ?)', [username, hashedPassword], function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to create user' });
        }

        const token = jwt.sign({ userId: this.lastID, username }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ token, user: { id: this.lastID, username } });
      });
    });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, username: user.username } });
  });
});

// Upload video
app.post('/api/upload', authenticateToken, upload.single('video'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video file uploaded' });
    }

    const { filename, originalname, path: filePath, size } = req.file;

    db.run(
      'INSERT INTO videos (user_id, filename, original_name, file_path, file_size) VALUES (?, ?, ?, ?, ?)',
      [req.user.userId, filename, originalname, filePath, size],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Failed to save video metadata' });
        }

        res.json({
          message: 'Video uploaded successfully',
          video: {
            id: this.lastID,
            filename,
            original_name: originalname,
            file_size: size,
            uploaded_at: new Date().toISOString()
          }
        });
      }
    );
  } catch (error) {
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Get user's videos
app.get('/api/videos', authenticateToken, (req, res) => {
  db.all(
    'SELECT * FROM videos WHERE user_id = ? ORDER BY uploaded_at DESC',
    [req.user.userId],
    (err, videos) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch videos' });
      }

      const videosWithUrls = videos.map(video => ({
        ...video,
        url: `/uploads/${video.filename}`
      }));

      res.json(videosWithUrls);
    }
  );
});

// Get all videos (for demo purposes)
app.get('/api/all-videos', (req, res) => {
  db.all(
    'SELECT v.*, u.username FROM videos v JOIN users u ON v.user_id = u.id ORDER BY v.uploaded_at DESC',
    (err, videos) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch videos' });
      }

      const videosWithUrls = videos.map(video => ({
        ...video,
        url: `/uploads/${video.filename}`
      }));

      res.json(videosWithUrls);
    }
  );
});

// Delete video
app.delete('/api/videos/:id', authenticateToken, (req, res) => {
  const videoId = req.params.id;

  db.get('SELECT * FROM videos WHERE id = ? AND user_id = ?', [videoId, req.user.userId], (err, video) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (!video) {
      return res.status(404).json({ error: 'Video not found' });
    }

    // Delete file from filesystem
    fs.unlink(video.file_path, (err) => {
      if (err) {
        console.error('Error deleting file:', err);
      }
    });

    // Delete from database
    db.run('DELETE FROM videos WHERE id = ?', [videoId], function(err) {
      if (err) {
        return res.status(500).json({ error: 'Failed to delete video' });
      }

      res.json({ message: 'Video deleted successfully' });
    });
  });
});

// VR Processing Routes

// Start VR conversion
app.post('/api/videos/:id/convert-vr', authenticateToken, async (req, res) => {
  try {
    const videoId = req.params.id;
    
    // Get video from database
    db.get('SELECT * FROM videos WHERE id = ? AND user_id = ?', [videoId, req.user.userId], async (err, video) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!video) {
        return res.status(404).json({ error: 'Video not found' });
      }
      
      if (video.vr_processed) {
        return res.status(400).json({ error: 'Video already converted to VR' });
      }
      
      // Update processing status
      db.run('UPDATE videos SET processing_status = ? WHERE id = ?', ['processing', videoId]);
      
      // Start VR conversion in background
      vrProcessor.convertToVR(video.file_path, videoId, (progress, message) => {
        io.emit('vr-progress', {
          videoId,
          progress,
          message
        });
      }).then(result => {
        if (result.success) {
          // Update database with VR results
          db.run(
            'UPDATE videos SET vr_processed = ?, vr_file_path = ?, vr_thumbnail_path = ?, processing_status = ?, vr_metadata = ? WHERE id = ?',
            [true, result.vrVideoPath, result.thumbnailPath, 'completed', JSON.stringify(result.metadata), videoId]
          );
          
          io.emit('vr-complete', {
            videoId,
            success: true,
            vrPath: result.vrVideoPath,
            thumbnailPath: result.thumbnailPath
          });
        } else {
          db.run('UPDATE videos SET processing_status = ? WHERE id = ?', ['failed', videoId]);
          io.emit('vr-error', {
            videoId,
            error: result.error
          });
        }
      });
      
      res.json({ message: 'VR conversion started', videoId });
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start VR conversion' });
  }
});

// Get VR processing status
app.get('/api/videos/:id/vr-status', authenticateToken, (req, res) => {
  const videoId = req.params.id;
  
  db.get('SELECT processing_status, vr_processed, vr_file_path, vr_thumbnail_path, vr_metadata FROM videos WHERE id = ? AND user_id = ?', 
    [videoId, req.user.userId], (err, video) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    
    if (!video) {
      return res.status(404).json({ error: 'Video not found' });
    }
    
    const status = vrProcessor.getProcessingStatus(videoId);
    
    res.json({
      processingStatus: video.processing_status,
      vrProcessed: video.vr_processed,
      vrFilePath: video.vr_file_path,
      vrThumbnailPath: video.vr_thumbnail_path,
      vrMetadata: video.vr_metadata ? JSON.parse(video.vr_metadata) : null,
      realTimeStatus: status
    });
  });
});

// Get VR video stream
app.get('/api/vr/:filename', (req, res) => {
  const filename = req.params.filename;
  const vrPath = path.join(__dirname, 'uploads', 'vr', filename);
  
  if (!fs.existsSync(vrPath)) {
    return res.status(404).json({ error: 'VR video not found' });
  }
  
  res.sendFile(vrPath);
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`VR Processing System initialized`);
});
