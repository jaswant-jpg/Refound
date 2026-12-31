
import { useMemo, useState, useEffect } from 'react'
import { supabase } from './lib/supabase'
import './App.css'

const categories = [
  { name: 'Electronics', icon: '⌁' },
  { name: 'Bags', icon: '▱' },
  { name: 'Accessories', icon: '◈' },
  { name: 'Documents', icon: '▤' },
  { name: 'All Items', icon: '⊞' },
]

const fallbackImage =
  'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?w=800&auto=format&fit=crop&q=85'

function formatItem(item) {
  return {
    id: item.id,
    name: item.title,
    category: item.category,
    location: item.location,
    date: item.created_at
      ? new Date(item.created_at).toLocaleDateString()
      : 'Recently',
    status: item.status,
    image: item.image_url?.trim() || fallbackImage,
  }
}

function App() {
  const [items, setItems] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All Items')
  const [showReport, setShowReport] = useState(false)
  const [reportType, setReportType] = useState('Lost')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePreview, setImagePreview] = useState('')

  const [form, setForm] = useState({
    name: '',
    category: 'Electronics',
    location: '',
  })

  // FETCH ITEMS FROM SUPABASE
  async function fetchItems() {
    const { data, error } = await supabase
      .from('items')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    setItems((data || []).map(formatItem))
  }

  useEffect(() => {
    async function loadItems() {
      try {
        await fetchItems()
      } catch (err) {
        setError(`Could not load items: ${err.message}`)
      } finally {
        setLoading(false)
      }
    }

    loadItems()
  }, [])

  // IMAGE SELECTION
  function handleImageChange(event) {
    const file = event.target.files?.[0]

    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be smaller than 5 MB.')
      event.target.value = ''
      return
    }

    if (imagePreview) URL.revokeObjectURL(imagePreview)

    setSelectedImage(file)
    setImagePreview(URL.createObjectURL(file))
    setError('')
  }

  // UPLOAD IMAGE TO SUPABASE STORAGE
  async function uploadImage(file) {
    const extension =
      file.name.split('.').pop()?.toLowerCase() || 'jpg'

    const filePath =
      `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`

    const { error } = await supabase.storage
      .from('item-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      })

    if (error) throw error

    const { data } = supabase.storage
      .from('item-images')
      .getPublicUrl(filePath)

    return data.publicUrl
  }

  // SEARCH AND FILTER
  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase()

    return items.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(query) ||
        item.location.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)

      const matchesCategory =
        category === 'All Items' || item.category === category

      return matchesSearch && matchesCategory
    })
  }, [items, search, category])

  // SUBMIT REPORT
  async function handleReport(event) {
    event.preventDefault()

    if (!form.name.trim() || !form.location.trim()) {
      setError('Please enter the item name and location.')
      return
    }

    setSaving(true)
    setError('')

    try {
      let imageUrl = null

      if (selectedImage) {
        imageUrl = await uploadImage(selectedImage)
      }

      const { error: insertError } = await supabase
        .from('items')
        .insert({
          title: form.name.trim(),
          category: form.category,
          location: form.location.trim(),
          status: reportType,
          image_url: imageUrl,
        })

      if (insertError) throw insertError

      await fetchItems()

      setForm({
        name: '',
        category: 'Electronics',
        location: '',
      })

      if (imagePreview) URL.revokeObjectURL(imagePreview)

      setSelectedImage(null)
      setImagePreview('')
      setSearch('')
      setCategory('All Items')
      setShowReport(false)

    } catch (err) {
      console.error('ReFound submission error:', err)
      setError(`Submission failed: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="app">

      {/* NAVIGATION */}
      <header className="navbar">
        <a className="logo" href="#home">
          <span className="logo-mark">R</span>
          ReFound<span className="logo-dot">.</span>
        </a>

        <nav className="nav-links">
          <a className="nav-active" href="#home">Home</a>
          <a href="#browse">Browse Items</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#about">About</a>
        </nav>

        <button
          className="sign-in"
          onClick={() => {
            setError('')
            setShowReport(true)
          }}
        >
          <span>↗</span> Sign In
        </button>

        <button
          className="mobile-report"
          onClick={() => {
            setError('')
            setShowReport(true)
          }}
        >
          + Report
        </button>
      </header>

      <main>

        {/* HERO */}
        <section className="hero" id="home">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="live-dot" />
              A BETTER WAY TO FIND WHAT'S YOURS
            </div>

            <h1>
              Lost something?
              <br />
              Let's <span>bring it back.</span>
            </h1>

            <p className="hero-description">
              ReFound brings your campus community together to
              reconnect lost belongings with the people they belong to.
            </p>

            <form
              className="hero-search"
              onSubmit={(event) => {
                event.preventDefault()
                document.getElementById('browse')?.scrollIntoView({
                  behavior: 'smooth',
                })
              }}
            >
              <span className="search-icon">⌕</span>

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search an item, location or category..."
                aria-label="Search items"
              />

              <button type="submit" aria-label="Search">→</button>
            </form>

            <div className="hero-note">
              <span>✳</span>
              One campus. One community. A lot less lost.
            </div>
          </div>

          {/* VIT-AP IMAGE */}
          <div className="hero-visual">
            <img
              src="https://commons.wikimedia.org/wiki/Special:FilePath/AB2_VIT-AP.jpg"
              alt="APJ Abdul Kalam Academic Block, VIT-AP University"
            />

            <div className="photo-overlay" />

            <div className="photo-caption">
              <span>VIT-AP UNIVERSITY</span>
              <strong>Things find their way back.</strong>
            </div>

            <div className="floating-note">
              <span className="note-icon">↗</span>
              <span>
                <strong>Small actions.</strong>
                <small>Meaningful reunions.</small>
              </span>
            </div>

            <a
              className="photo-credit"
              href="https://commons.wikimedia.org/wiki/File:AB2_VIT-AP.jpg"
              target="_blank"
              rel="noreferrer"
            >
              Photo: Someone Apex / Wikimedia Commons · CC BY-SA 4.0
            </a>
          </div>
        </section>

        {/* CATEGORIES */}
        <section className="category-strip">
          {categories.map((item) => (
            <button
              key={item.name}
              className={
                category === item.name
                  ? 'category active-category'
                  : 'category'
              }
              onClick={() => {
                setCategory(item.name)
                document.getElementById('browse')?.scrollIntoView({
                  behavior: 'smooth',
                })
              }}
            >
              <span className="category-icon">{item.icon}</span>
              {item.name}
              <span className="category-arrow">↗</span>
            </button>
          ))}
        </section>

        {/* BROWSE ITEMS */}
        <section className="browse-section" id="browse">
          <div className="section-heading">
            <div>
              <div className="eyebrow">
                <span className="green-line" />
                THE COMMUNITY REGISTER
              </div>

              <h2>Recently reported<span>.</span></h2>

              <p>
                Take a look at the latest items reported on campus.
              </p>
            </div>

            <button
              className="view-all"
              onClick={() => {
                setCategory('All Items')
                setSearch('')
              }}
            >
              View all items <span>→</span>
            </button>
          </div>

          <div className="filter-row">
            <div className="filter-label">BROWSE BY CATEGORY</div>

            <div className="filter-buttons">
              {categories.map((item) => (
                <button
                  key={item.name}
                  className={
                    category === item.name ? 'filter-active' : ''
                  }
                  onClick={() => setCategory(item.name)}
                >
                  {item.name}
                </button>
              ))}
            </div>
          </div>

          {loading && (
            <p className="loading-message">
              Loading campus reports...
            </p>
          )}

          {error && !showReport && (
            <p role="alert" style={{ color: '#b42318' }}>
              {error}
            </p>
          )}

          {!loading && (
            <div className="items-grid">
              {filteredItems.map((item) => (
                <article className="item-card" key={item.id}>

                  {/* ITEM IMAGE */}
                  <div className="item-image">
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.onerror = null
                        event.currentTarget.src = fallbackImage
                      }}
                    />

                    <span className={`status-tag ${item.status.toLowerCase()}`}>
                      {item.status}
                    </span>

                    <button
                      className="save-item"
                      aria-label={`Save ${item.name}`}
                      onClick={(event) =>
                        event.currentTarget.classList.toggle('saved')
                      }
                    >
                      ♡
                    </button>
                  </div>

                  {/* ITEM DETAILS */}
                  <div className="item-info">
                    <div className="item-title-row">
                      <h3>{item.name}</h3>
                      <span className="item-arrow">↗</span>
                    </div>

                    <p><span>⌖</span> {item.location}</p>

                    <div className="item-meta">
                      <span>◷ {item.date}</span>
                      <span>{item.category}</span>
                    </div>
                  </div>

                </article>
              ))}
            </div>
          )}

          {!loading && !error && filteredItems.length === 0 && (
            <div className="empty-state">
              <span>⌕</span>
              <h3>No items found</h3>
              <p>
                Try another search or choose a different category.
              </p>

              <button
                onClick={() => {
                  setSearch('')
                  setCategory('All Items')
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </section>

        {/* HOW IT WORKS */}
        <section className="how-section" id="how-it-works">
          <div className="how-intro">
            <div className="eyebrow">
              <span className="green-line" />
              SIMPLE BY DESIGN
            </div>

            <h2>
              A little help goes
              <br />
              a long way<span>.</span>
            </h2>

            <p>
              Getting something back shouldn't be complicated.
              Here's how the community makes it happen.
            </p>
          </div>

          <div className="steps">
            <div className="step">
              <span className="step-number">01</span>
              <div className="step-symbol">＋</div>
              <h3>Report an item</h3>
              <p>
                Share the details of something you've lost or found.
              </p>
            </div>

            <div className="step">
              <span className="step-number">02</span>
              <div className="step-symbol">⌕</div>
              <h3>Discover a match</h3>
              <p>
                Browse recent reports and look for belongings you recognise.
              </p>
            </div>

            <div className="step">
              <span className="step-number">03</span>
              <div className="step-symbol">↗</div>
              <h3>Reconnect</h3>
              <p>
                Follow up with the right people and arrange a return.
              </p>
            </div>
          </div>
        </section>

        {/* REPORT BANNER */}
        <section className="report-banner" id="about">
          <div className="banner-decoration">R.</div>

          <div>
            <div className="eyebrow">BE PART OF THE COMMUNITY</div>

            <h2>
              Found something?
              <br />
              Make someone's day.
            </h2>

            <p>
              A quick report could help someone recover something important.
            </p>
          </div>

          <button
            onClick={() => {
              setError('')
              setShowReport(true)
            }}
          >
            Report an item <span>↗</span>
          </button>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="footer">
        <a className="logo" href="#home">
          <span className="logo-mark">R</span>
          ReFound<span className="logo-dot">.</span>
        </a>

        <p>Lost things deserve another chance.</p>

        <span>MADE FOR CAMPUS COMMUNITIES · 2026</span>
      </footer>

      {/* REPORT MODAL */}
      {showReport && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!saving) setShowReport(false)
          }}
        >
          <div
            className="report-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              disabled={saving}
              onClick={() => setShowReport(false)}
            >
              ×
            </button>

            <div className="eyebrow">
              <span className="green-line" />
              ADD TO THE REGISTER
            </div>

            <h2>Report an item<span>.</span></h2>

            <p className="modal-description">
              Share a few details to add an entry to the community register.
            </p>

            <div className="report-type">
              <button
                className={reportType === 'Lost' ? 'type-selected' : ''}
                onClick={() => setReportType('Lost')}
                type="button"
              >
                I lost something
              </button>

              <button
                className={reportType === 'Found' ? 'type-selected' : ''}
                onClick={() => setReportType('Found')}
                type="button"
              >
                I found something
              </button>
            </div>

            <form onSubmit={handleReport}>
              <label>
                ITEM NAME

                <input
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  placeholder="e.g. Black backpack"
                />
              </label>

              <label>
                CATEGORY

                <select
                  value={form.category}
                  onChange={(event) =>
                    setForm({ ...form, category: event.target.value })
                  }
                >
                  {categories
                    .filter((item) => item.name !== 'All Items')
                    .map((item) => (
                      <option key={item.name} value={item.name}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </label>

              <label>
                LOCATION

                <input
                  required
                  value={form.location}
                  onChange={(event) =>
                    setForm({ ...form, location: event.target.value })
                  }
                  placeholder="Where was it lost or found?"
                />
              </label>

              {/* IMAGE UPLOAD */}
              <label>
                ITEM PHOTO (OPTIONAL)

                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  disabled={saving}
                />
              </label>

              {imagePreview && (
                <div style={{ margin: '12px 0' }}>
                  <img
                    src={imagePreview}
                    alt="Selected item preview"
                    style={{
                      width: '100%',
                      maxHeight: '180px',
                      objectFit: 'contain',
                      borderRadius: '10px',
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      if (imagePreview) URL.revokeObjectURL(imagePreview)
                      setSelectedImage(null)
                      setImagePreview('')
                    }}
                    disabled={saving}
                  >
                    Remove photo
                  </button>
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  style={{
                    color: '#b42318',
                    fontSize: '13px',
                    overflowWrap: 'anywhere',
                  }}
                >
                  {error}
                </p>
              )}

              <button
                className="submit-report"
                type="submit"
                disabled={saving}
              >
                {saving ? 'Uploading and saving...' : 'Add report to register ↗'}
              </button>
            </form>

            <p className="demo-note">
              Your report will be saved to the ReFound campus register.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
