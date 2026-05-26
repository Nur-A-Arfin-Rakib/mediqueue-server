require('dotenv').config()
const express = require('express')
const cors = require('cors')
const jwt = require('jsonwebtoken')
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb')
const verifyToken = require('./middleware/verifyToken')

const app = express()
const port = process.env.PORT || 5000

// Middleware
app.use(cors({
 origin: [process.env.CLIENT_URL || 'http://localhost:5173', 'https://mediqueue-client-eight.vercel.app'],
  credentials: true
}))
app.use(express.json())

// MongoDB
const client = new MongoClient(process.env.MONGODB_URI, {
  serverApi: { version: ServerApiVersion.v1, strict: true, deprecationErrors: true },
  directConnection: false,
  family: 4
})

async function run() {
  try {
    await client.connect()
    const db = client.db('mediqueue')
    const tutorsCol = db.collection('tutors')
    const bookingsCol = db.collection('bookings')
    console.log('✅ Connected to MongoDB')

    // ── JWT ──────────────────────────────────────────────
    app.post('/jwt', (req, res) => {
      const { email } = req.body
      if (!email) return res.status(400).json({ message: 'Email required' })
      const token = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '7d' })
      res.json({ token })
    })

    // ── TUTORS ───────────────────────────────────────────

    // Get all tutors (with optional search, date filter, limit)
    app.get('/tutors', async (req, res) => {
      try {
        const { search, startDate, endDate, limit } = req.query
        const query = {}
        if (search) query.name = { $regex: search, $options: 'i' }
        if (startDate || endDate) {
          query.sessionStartDate = {}
          if (startDate) query.sessionStartDate.$gte = new Date(startDate)
          if (endDate) query.sessionStartDate.$lte = new Date(endDate)
        }
        let cursor = tutorsCol.find(query).sort({ _id: -1 })
        if (limit) cursor = cursor.limit(parseInt(limit))
        const tutors = await cursor.toArray()
        res.json(tutors)
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // Get single tutor
    app.get('/tutors/:id', async (req, res) => {
      try {
        const tutor = await tutorsCol.findOne({ _id: new ObjectId(req.params.id) })
        if (!tutor) return res.status(404).json({ message: 'Tutor not found' })
        res.json(tutor)
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // Add tutor (private)
    app.post('/tutors', verifyToken, async (req, res) => {
      try {
        const result = await tutorsCol.insertOne({ ...req.body, createdAt: new Date() })
        res.json({ insertedId: result.insertedId, message: 'Tutor added successfully' })
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // Update tutor (private)
    app.put('/tutors/:id', verifyToken, async (req, res) => {
      try {
        const { _id, ...updateData } = req.body
        const result = await tutorsCol.updateOne(
          { _id: new ObjectId(req.params.id) },
          { $set: updateData }
        )
        res.json({ modifiedCount: result.modifiedCount, message: 'Tutor updated' })
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // Delete tutor (private)
    app.delete('/tutors/:id', verifyToken, async (req, res) => {
      try {
        const result = await tutorsCol.deleteOne({ _id: new ObjectId(req.params.id) })
        res.json({ deletedCount: result.deletedCount, message: 'Tutor deleted' })
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // Decrease slot after booking
    app.patch('/tutors/:id/decrease-slot', verifyToken, async (req, res) => {
      try {
        const tutor = await tutorsCol.findOne({ _id: new ObjectId(req.params.id) })
        if (!tutor || tutor.totalSlot <= 0) return res.status(400).json({ message: 'No slots available' })
        await tutorsCol.updateOne({ _id: new ObjectId(req.params.id) }, { $inc: { totalSlot: -1 } })
        res.json({ message: 'Slot decreased' })
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // My tutors (private - by creator email)
    app.get('/my-tutors', verifyToken, async (req, res) => {
      try {
        const { email } = req.query
        if (req.user.email !== email) return res.status(403).json({ message: 'Forbidden' })
        const tutors = await tutorsCol.find({ creatorEmail: email }).sort({ _id: -1 }).toArray()
        res.json(tutors)
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // ── BOOKINGS ─────────────────────────────────────────

    // Create booking (private)
    app.post('/bookings', verifyToken, async (req, res) => {
      try {
        const result = await bookingsCol.insertOne({ ...req.body, createdAt: new Date() })
        res.json({ insertedId: result.insertedId, message: 'Booking created' })
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // My bookings (private)
    app.get('/my-bookings', verifyToken, async (req, res) => {
      try {
        const { email } = req.query
        if (req.user.email !== email) return res.status(403).json({ message: 'Forbidden' })
        const bookings = await bookingsCol.find({ studentEmail: email }).sort({ _id: -1 }).toArray()
        res.json(bookings)
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // Cancel booking (private)
    app.patch('/bookings/:id/cancel', verifyToken, async (req, res) => {
      try {
        await bookingsCol.updateOne({ _id: new ObjectId(req.params.id) }, { $set: { status: 'cancelled' } })
        res.json({ message: 'Booking cancelled' })
      } catch (err) { res.status(500).json({ message: err.message }) }
    })

    // Health check
    app.get('/', (req, res) => res.json({ message: 'MediQueue API running ✅' }))

  } finally {
    // Keep connection alive
  }
}

run().catch(console.dir)

app.listen(port, () => console.log(`🚀 Server running on port ${port}`))
