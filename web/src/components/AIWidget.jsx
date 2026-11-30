import { useState } from 'react'
import { MessageSquare, Send, Sparkles, X } from 'lucide-react'
import { AuthError, apiFetch } from '../api'

/**
 * Floating small corner AI Assistant widget (Evaluasi 1D).
 * Does not occupy full screen or overshadow main parking features.
 */
function AIWidget({ token, currentUser, onAuthExpired }) {
  const [isOpen, setIsOpen] = useState(false)
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        currentUser?.role === 'admin'
          ? 'Hi! I am your On-Park AI Assistant. Ask me about live occupancy across locations or area insights.'
          : 'Hi! I am your On-Park AI Assistant. Ask me for the best parking spot (motor/mobil) or interesting places to visit near any On-Park location!',
      isAi: false,
    },
  ])

  const quickPrompts =
    currentUser?.role === 'admin'
      ? [
          'Summarize today’s parking occupancy',
          'Which location needs attention right now?',
          'Compare available mobil vs motor slots',
        ]
      : [
          'Best & cheapest spot for 2 hours',
          'Interesting places & food near Central Mall Parking',
          'Available motor slots right now',
        ]

  async function sendPrompt(promptText) {
    const clean = String(promptText || '').trim()
    if (!clean || isSending) return

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    }
    setMessages((prev) => [...prev, userMsg])
    setInputText('')
    setIsSending(true)

    try {
      const data = await apiFetch('/api/ai/suggest-spot', {
        method: 'POST',
        token,
        body: {
          preference: clean,
          duration_hours: 2,
        },
      })

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text:
            data.suggestion ||
            'No recommendation returned. Please try rephrasing your question.',
          isAi: true,
        },
      ])
    } catch (err) {
      if (err instanceof AuthError) {
        onAuthExpired()
        return
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text:
            err.message ||
            'AI assistant is temporarily busy. Please try again in a moment.',
          retryPrompt: clean,
        },
      ])
    } finally {
      setIsSending(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    sendPrompt(inputText)
  }

  return (
    <div className="ai-widget-anchor">
      {isOpen && (
        <div className="ai-widget-panel" role="dialog" aria-label="On-Park AI">
          <div className="ai-widget-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="ai-widget-avatar">
                <Sparkles size={17} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <strong style={{ fontSize: '14px' }}>On-Park AI</strong>
                  <span className="ai-badge" style={{ padding: '2px 8px', fontSize: '10.5px' }}>
                    AI-generated
                  </span>
                </div>
                <span className="ai-widget-online">
                  Online · Smart Parking &amp; Nearby Guide
                </span>
              </div>
            </div>

            <button
              type="button"
              className="neu-icon-btn"
              style={{ width: '34px', height: '34px', borderRadius: '10px' }}
              onClick={() => setIsOpen(false)}
              aria-label="Close AI Assistant"
            >
              <X size={16} />
            </button>
          </div>

          <div className="ai-widget-messages">
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="ai-bubble user">
                    <small>You</small>
                    <p>{msg.text}</p>
                  </div>
                )
              }
              if (msg.role === 'error') {
                return (
                  <div key={msg.id} className="ai-bubble error">
                    <p>{msg.text}</p>
                    {msg.retryPrompt && (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '5px 10px', fontSize: '11.5px', marginTop: '6px' }}
                        onClick={() => sendPrompt(msg.retryPrompt)}
                      >
                        Retry
                      </button>
                    )}
                  </div>
                )
              }
              return (
                <div key={msg.id} className="ai-bubble assistant">
                  <div className="ai-bubble-meta">
                    <small>On-Park AI</small>
                    {msg.isAi && (
                      <span className="ai-mini-tag">AI-generated</span>
                    )}
                  </div>
                  <p>{msg.text}</p>
                </div>
              )
            })}

            {messages.length === 1 && !isSending && (
              <div className="ai-quick-chips">
                {quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="ai-quick-chip"
                    onClick={() => sendPrompt(q)}
                  >
                    <Sparkles size={12} />
                    <span>{q}</span>
                  </button>
                ))}
              </div>
            )}

            {isSending && (
              <div className="ai-bubble assistant">
                <small>On-Park AI</small>
                <p style={{ color: 'var(--text-muted)' }}>Thinking • • •</p>
              </div>
            )}
          </div>

          <form className="ai-widget-composer" onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Ask spots or nearby places..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isSending}
            />
            <button
              type="submit"
              className="ai-send-btn"
              disabled={isSending || !inputText.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        className={`ai-widget-fab ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        title="Ask On-Park AI Assistant"
        aria-label="Toggle On-Park AI Assistant"
      >
        {isOpen ? <MessageSquare size={20} /> : <Sparkles size={21} />}
        <span className="ai-fab-label">On-Park AI</span>
      </button>
    </div>
  )
}

export default AIWidget
