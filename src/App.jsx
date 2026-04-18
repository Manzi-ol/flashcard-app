import { useState, useEffect, useCallback, useRef } from 'react'
import './App.css'

const STORAGE_KEY = 'flashcard-app-v1'

const SAMPLE_DECK = {
  id: 'sample-1',
  name: 'JavaScript Basics',
  subject: 'Programming',
  createdAt: new Date().toISOString(),
  lastStudied: null,
  avgScore: null,
  cards: [
    { id: 'c1', front: 'What is a closure in JavaScript?', back: 'A closure is a function that retains access to its outer scope variables even after the outer function has returned.' },
    { id: 'c2', front: 'What is the difference between == and ===?', back: '== checks value equality with type coercion. === checks both value and type (strict equality).' },
    { id: 'c3', front: 'What does "hoisting" mean in JS?', back: 'Hoisting moves variable and function declarations to the top of their scope before code execution. var is hoisted (undefined), let/const are not initialized.' },
    { id: 'c4', front: 'What is the Event Loop?', back: 'The event loop processes the call stack and callback queue, allowing async operations (like setTimeout) to execute after synchronous code finishes.' },
    { id: 'c5', front: 'What is a Promise?', back: 'A Promise is an object representing the eventual result of an async operation. It can be pending, fulfilled, or rejected.' },
    { id: 'c6', front: 'Explain "this" in JavaScript', back: '"this" refers to the execution context. In a method it refers to the object, in a regular function to the global object (or undefined in strict mode), and in arrow functions it inherits from the enclosing scope.' },
    { id: 'c7', front: 'What is the difference between let, const, and var?', back: 'var is function-scoped and hoisted. let is block-scoped, not hoisted. const is block-scoped, not hoisted, and cannot be reassigned (though objects it points to can be mutated).' },
    { id: 'c8', front: 'What is Array destructuring?', back: 'Destructuring extracts values from arrays into variables: const [a, b] = [1, 2]. Rest syntax: const [first, ...rest] = arr.' },
  ]
}

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2) }

function formatTime(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function getMotivational(pct) {
  if (pct === 100) return 'Perfect score! Outstanding work!'
  if (pct >= 80) return 'Great job! You really know this material!'
  if (pct >= 60) return 'Good effort! Keep reviewing to master it.'
  if (pct >= 40) return 'Keep going! Practice makes perfect.'
  return 'Don\'t give up — review the deck again!'
}

// VIEW: 'decks' | 'detail' | 'study' | 'results'
export default function App() {
  const [decks, setDecks] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) return JSON.parse(saved)
    } catch {}
    return [SAMPLE_DECK]
  })
  const [view, setView] = useState('decks')
  const [activeDeckId, setActiveDeckId] = useState(null)
  const [showDeckModal, setShowDeckModal] = useState(false)
  const [showCardModal, setShowCardModal] = useState(false)
  const [editCard, setEditCard] = useState(null)
  const [deckForm, setDeckForm] = useState({ name: '', subject: '' })
  const [cardForm, setCardForm] = useState({ front: '', back: '' })

  // Study state
  const [queue, setQueue] = useState([])
  const [queueIndex, setQueueIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [correct, setCorrect] = useState(0)
  const [total, setTotal] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [results, setResults] = useState(null)
  const timerRef = useRef(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(decks))
  }, [decks])

  useEffect(() => {
    const handleKey = (e) => {
      if (view === 'study' && e.code === 'Space') {
        e.preventDefault()
        setFlipped(f => !f)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [view])

  useEffect(() => {
    if (view === 'study') {
      timerRef.current = setInterval(() => setElapsed(s => s + 1), 1000)
    } else {
      clearInterval(timerRef.current)
    }
    return () => clearInterval(timerRef.current)
  }, [view])

  const activeDeck = decks.find(d => d.id === activeDeckId) || null

  const startStudy = useCallback((deckId) => {
    const deck = decks.find(d => d.id === deckId)
    if (!deck || deck.cards.length === 0) return
    setActiveDeckId(deckId)
    setQueue([...deck.cards].sort(() => Math.random() - 0.5))
    setQueueIndex(0)
    setFlipped(false)
    setCorrect(0)
    setTotal(deck.cards.length)
    setElapsed(0)
    setResults(null)
    setView('study')
  }, [decks])

  const handleGotIt = useCallback(() => {
    const newCorrect = correct + 1
    const nextIndex = queueIndex + 1
    setFlipped(false)
    if (nextIndex >= queue.length) {
      const pct = Math.round((newCorrect / total) * 100)
      setResults({ correct: newCorrect, total, pct, time: elapsed })
      setDecks(prev => prev.map(d =>
        d.id === activeDeckId
          ? { ...d, lastStudied: new Date().toISOString(), avgScore: pct }
          : d
      ))
      setView('results')
    } else {
      setTimeout(() => setQueueIndex(nextIndex), 50)
      setCorrect(newCorrect)
    }
  }, [correct, queueIndex, queue, total, elapsed, activeDeckId])

  const handleTryAgain = useCallback(() => {
    const current = queue[queueIndex]
    setFlipped(false)
    const newQueue = [...queue]
    newQueue.splice(queueIndex, 1)
    const insertAt = Math.min(queueIndex + 2, newQueue.length)
    newQueue.splice(insertAt, 0, current)
    setTimeout(() => {
      setQueue(newQueue)
      if (queueIndex >= newQueue.length) setQueueIndex(0)
    }, 50)
  }, [queue, queueIndex])

  const handleSaveDeck = () => {
    if (!deckForm.name.trim()) return
    const newDeck = { id: genId(), name: deckForm.name.trim(), subject: deckForm.subject.trim() || 'General', createdAt: new Date().toISOString(), lastStudied: null, avgScore: null, cards: [] }
    setDecks(prev => [newDeck, ...prev])
    setDeckForm({ name: '', subject: '' })
    setShowDeckModal(false)
  }

  const handleDeleteDeck = (deckId) => {
    setDecks(prev => prev.filter(d => d.id !== deckId))
  }

  const handleSaveCard = () => {
    if (!cardForm.front.trim() || !cardForm.back.trim()) return
    if (editCard) {
      setDecks(prev => prev.map(d =>
        d.id === activeDeckId
          ? { ...d, cards: d.cards.map(c => c.id === editCard.id ? { ...c, front: cardForm.front, back: cardForm.back } : c) }
          : d
      ))
    } else {
      const newCard = { id: genId(), front: cardForm.front.trim(), back: cardForm.back.trim() }
      setDecks(prev => prev.map(d =>
        d.id === activeDeckId ? { ...d, cards: [...d.cards, newCard] } : d
      ))
    }
    setCardForm({ front: '', back: '' })
    setEditCard(null)
    setShowCardModal(false)
  }

  const handleDeleteCard = (cardId) => {
    setDecks(prev => prev.map(d =>
      d.id === activeDeckId ? { ...d, cards: d.cards.filter(c => c.id !== cardId) } : d
    ))
  }

  const openEditCard = (card) => {
    setEditCard(card)
    setCardForm({ front: card.front, back: card.back })
    setShowCardModal(true)
  }

  // ---- RENDER ----

  if (view === 'study' && queue.length > 0 && queueIndex < queue.length) {
    const card = queue[queueIndex]
    return (
      <div className="app">
        <header className="header">
          <div>
            <h1>{activeDeck?.name}</h1>
            <div className="header-sub">Study Mode</div>
          </div>
          <button className="btn-secondary" onClick={() => setView('detail')}>Exit Study</button>
        </header>
        <div className="study-view">
          <div className="study-progress">Card {queueIndex + 1} of {queue.length}</div>
          <div className="study-timer">Time: {formatTime(elapsed)}</div>
          <div className="flip-card-container" onClick={() => setFlipped(f => !f)}>
            <div className={`flip-card-inner${flipped ? ' flipped' : ''}`}>
              <div className="flip-card-front">
                <div className="flip-card-label">Question</div>
                <div className="flip-card-text">{card.front}</div>
              </div>
              <div className="flip-card-back">
                <div className="flip-card-label">Answer</div>
                <div className="flip-card-text">{card.back}</div>
              </div>
            </div>
          </div>
          {!flipped ? (
            <div className="flip-hint">Click the card or press Space to reveal the answer</div>
          ) : (
            <div className="study-actions">
              <button className="btn-try-again" onClick={handleTryAgain}>✗ Try Again</button>
              <button className="btn-got-it" onClick={handleGotIt}>✓ Got it</button>
            </div>
          )}
          <div style={{ marginTop: '20px', fontSize: '0.82rem', color: 'var(--muted)' }}>
            Correct so far: {correct}
          </div>
        </div>
      </div>
    )
  }

  if (view === 'results' && results) {
    return (
      <div className="app">
        <header className="header">
          <h1>Session Complete</h1>
        </header>
        <div className="results-view">
          <div className="results-score">{results.pct}%</div>
          <div className="results-label">Score</div>
          <div className="results-msg">{getMotivational(results.pct)}</div>
          <div className="results-stats">
            <div className="stat-item">
              <div className="stat-val" style={{ color: 'var(--green)' }}>{results.correct}</div>
              <div className="stat-lbl">Correct</div>
            </div>
            <div className="stat-item">
              <div className="stat-val" style={{ color: '#e07070' }}>{results.total - results.correct}</div>
              <div className="stat-lbl">Missed</div>
            </div>
            <div className="stat-item">
              <div className="stat-val">{formatTime(results.time)}</div>
              <div className="stat-lbl">Time</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn-primary" onClick={() => startStudy(activeDeckId)}>Study Again</button>
            <button className="btn-secondary" onClick={() => setView('detail')}>Back to Deck</button>
            <button className="btn-secondary" onClick={() => setView('decks')}>All Decks</button>
          </div>
        </div>
      </div>
    )
  }

  if (view === 'detail' && activeDeck) {
    return (
      <div className="app">
        <header className="header">
          <h1>Flashcard App</h1>
        </header>
        <div className="deck-detail">
          <button className="back-btn" onClick={() => setView('decks')}>← All Decks</button>
          <div className="deck-detail-header">
            <div>
              <h2>{activeDeck.name}</h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{activeDeck.subject} · {activeDeck.cards.length} cards</span>
            </div>
            <div className="header-actions">
              <button className="btn-secondary" onClick={() => { setCardForm({ front: '', back: '' }); setEditCard(null); setShowCardModal(true) }}>+ Add Card</button>
              {activeDeck.cards.length > 0 && (
                <button className="btn-primary" onClick={() => startStudy(activeDeck.id)}>Study Now</button>
              )}
              <button className="btn-danger" onClick={() => { handleDeleteDeck(activeDeck.id); setView('decks') }}>Delete Deck</button>
            </div>
          </div>
          {activeDeck.cards.length === 0 ? (
            <div className="empty-decks">
              <div className="icon">🃏</div>
              <div>No cards yet. Click <strong>+ Add Card</strong> to add your first card.</div>
            </div>
          ) : (
            <div className="card-list">
              {activeDeck.cards.map((card, i) => (
                <div className="card-item" key={card.id}>
                  <div className="card-item-content">
                    <div className="card-front">Q{i + 1}: {card.front}</div>
                    <div className="card-back">A: {card.back}</div>
                  </div>
                  <div className="card-item-actions">
                    <button className="btn-secondary" style={{ fontSize: '0.78rem', padding: '5px 10px' }} onClick={() => openEditCard(card)}>Edit</button>
                    <button className="btn-danger" onClick={() => handleDeleteCard(card.id)}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {showCardModal && (
          <div className="modal-overlay" onClick={() => setShowCardModal(false)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <h3>{editCard ? 'Edit Card' : 'New Card'}</h3>
              <label>Front (Question)</label>
              <textarea value={cardForm.front} onChange={e => setCardForm(f => ({ ...f, front: e.target.value }))} placeholder="Enter the question..." />
              <label>Back (Answer)</label>
              <textarea value={cardForm.back} onChange={e => setCardForm(f => ({ ...f, back: e.target.value }))} placeholder="Enter the answer..." />
              <div className="modal-actions">
                <button className="btn-secondary" onClick={() => setShowCardModal(false)}>Cancel</button>
                <button className="btn-primary" onClick={handleSaveCard}>Save Card</button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Deck list view
  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Flashcard App</h1>
          <div className="header-sub">Study smarter, not harder</div>
        </div>
        <button className="btn-primary" onClick={() => { setDeckForm({ name: '', subject: '' }); setShowDeckModal(true) }}>+ New Deck</button>
      </header>
      <div className="deck-view">
        <div className="deck-view-header">
          <h2>Your Decks ({decks.length})</h2>
        </div>
        {decks.length === 0 ? (
          <div className="empty-decks">
            <div className="icon">📚</div>
            <div>No decks yet. Create your first deck to start studying!</div>
          </div>
        ) : (
          <div className="deck-grid">
            {decks.map(deck => (
              <div className="deck-card" key={deck.id} onClick={() => { setActiveDeckId(deck.id); setView('detail') }}>
                <div className="deck-card-name">{deck.name}</div>
                <span className="deck-card-tag">{deck.subject}</span>
                <div className="deck-card-meta">
                  <div>{deck.cards.length} card{deck.cards.length !== 1 ? 's' : ''}</div>
                  <div>Last studied: {deck.lastStudied ? new Date(deck.lastStudied).toLocaleDateString() : 'Never'}</div>
                  <div>Avg score: {deck.avgScore !== null ? `${deck.avgScore}%` : '—'}</div>
                </div>
                <div className="deck-card-actions" onClick={e => e.stopPropagation()}>
                  <button className="btn-primary" style={{ fontSize: '0.78rem', padding: '6px 14px' }} onClick={() => startStudy(deck.id)} disabled={deck.cards.length === 0}>Study</button>
                  <button className="btn-danger" onClick={() => handleDeleteDeck(deck.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showDeckModal && (
        <div className="modal-overlay" onClick={() => setShowDeckModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>New Deck</h3>
            <label>Deck Name</label>
            <input value={deckForm.name} onChange={e => setDeckForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. JavaScript Basics" />
            <label>Subject Tag</label>
            <input value={deckForm.subject} onChange={e => setDeckForm(f => ({ ...f, subject: e.target.value }))} placeholder="e.g. Programming" />
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setShowDeckModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleSaveDeck}>Create Deck</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
