import { useState } from 'react'
import { BrowserProvider } from 'ethers'
import { LOCAL_CHAIN_ID } from './contracts/contractConfig'
import './App.css'

const reports = [
  {
    id: 1,
    type: 'Lost',
    category: 'Electronics',
    title: 'Black wireless headphones',
    location: 'Central Library, Lahore',
    date: 'Today · 10:30 AM',
    mark: '🎧',
    tone: 'lavender',
  },
  {
    id: 2,
    type: 'Found',
    category: 'Accessories',
    title: 'Silver keychain with 3 keys',
    location: 'Civic Center, Islamabad',
    date: 'Yesterday · 4:15 PM',
    mark: '🔑',
    tone: 'mint',
  },
  {
    id: 3,
    type: 'Lost',
    category: 'Documents',
    title: 'Brown leather wallet',
    location: 'University Road, Karachi',
    date: 'Dec 26 · 2:00 PM',
    mark: '👛',
    tone: 'peach',
  },
]

function App() {
  const [search, setSearch] = useState('')
  const [walletAddress, setWalletAddress] = useState('')
  const [walletChainId, setWalletChainId] = useState(null)
  const [walletNotice, setWalletNotice] = useState('')
  const [isConnecting, setIsConnecting] = useState(false)

  async function connectWallet() {
    setWalletNotice('')

    if (!window.ethereum) {
      setWalletNotice('MetaMask or a compatible browser wallet was not found.')
      return
    }

    setIsConnecting(true)

    try {
      const provider = new BrowserProvider(window.ethereum)
      const accounts = await provider.send('eth_requestAccounts', [])
      const network = await provider.getNetwork()
      const address = accounts[0] ?? ''
      const chainId = Number(network.chainId)

      setWalletAddress(address)
      setWalletChainId(chainId)
      setWalletNotice(
        chainId === LOCAL_CHAIN_ID
          ? 'Wallet connected to the local Hardhat network.'
          : `Wallet connected. Switch to the local Hardhat network (chain ID ${LOCAL_CHAIN_ID}).`,
      )
    } catch (error) {
      setWalletNotice(
        error?.code === 4001
          ? 'Wallet connection was cancelled.'
          : 'Unable to connect wallet. Please try again.',
      )
    } finally {
      setIsConnecting(false)
    }
  }

  const shortWalletAddress = walletAddress
    ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
    : ''

  const visibleReports = reports.filter((report) =>
    `${report.title} ${report.location} ${report.category}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  )

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Findly home">
          <span className="brand-mark">f</span>
          <span>findly</span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-link active" href="#reports">Browse items</a>
          <a className="nav-link" href="#how-it-works">How it works</a>
        </nav>
        <button className="wallet-button" type="button" onClick={connectWallet} disabled={isConnecting}>
          <span className={`wallet-dot ${walletAddress ? 'connected' : ''}`} />
          {isConnecting ? 'Connecting...' : walletAddress ? shortWalletAddress : 'Connect wallet'}
        </button>
      </header>

      {walletNotice && (
        <p
          className={`wallet-notice ${walletChainId === LOCAL_CHAIN_ID ? 'success' : 'warning'}`}
          role="status"
        >
          {walletNotice}
        </p>
      )}

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span /> COMMUNITY POWERED · ON-CHAIN</div>
            <h1>Lost something?<br /><span>Let’s find it.</span></h1>
            <p className="hero-description">
              A little help from your community can bring your important things back home.
            </p>
            <div className="hero-actions">
              <a className="primary-button" href="#reports">Explore reports <span aria-hidden="true">↗</span></a>
              <a className="text-button" href="#how-it-works">See how it works <span aria-hidden="true">↓</span></a>
            </div>
            <div className="community-note"><span className="avatar-stack"><i>🌼</i><i>🧢</i><i>🪴</i></span><span>Neighbors helping neighbors, one item at a time.</span></div>
          </div>
          <div className="hero-art" aria-label="Illustration of a found item">
            <div className="art-sun" />
            <div className="art-note note-one">FOUND IT! <span>✦</span></div>
            <div className="art-card">
              <div className="art-card-top"><span>GOOD THINGS</span><span>№ 024</span></div>
              <div className="art-bag">👜</div>
              <div className="art-card-bottom"><span>the little things<br />find their way</span><b>↗</b></div>
            </div>
            <div className="art-spark spark-one">✳</div><div className="art-spark spark-two">✦</div>
            <div className="art-note note-two">BACK TO YOU <span>♥</span></div>
            <div className="art-ground" />
          </div>
        </section>

        <section className="stats-row" aria-label="Community activity">
          <div><strong>1,284</strong><span>items reunited</span></div>
          <div><strong>06</strong><span>cities connected</span></div>
          <div><strong>100%</strong><span>community powered</span></div>
          <p>Small acts. Big relief.</p>
        </section>

        <section className="reports-section" id="reports">
          <div className="section-heading">
            <div><div className="eyebrow">THE COMMUNITY BOARD</div><h2>Recently reported</h2></div>
            <a className="view-all" href="#reports">View all reports <span aria-hidden="true">↗</span></a>
          </div>
          <label className="search-box"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search an item, place, or category..." aria-label="Search reports" /><kbd>⌘ K</kbd></label>
          <div className="report-grid">
            {visibleReports.map((report) => (
              <article className="report-card" key={report.id}>
                <div className={`item-art ${report.tone}`}><span className="item-emoji">{report.mark}</span><span className={`status-pill ${report.type.toLowerCase()}`}>{report.type}</span><span className="item-category">{report.category}</span></div>
                <div className="report-info"><div className="report-title-row"><h3>{report.title}</h3><span className="report-arrow" aria-hidden="true">↗</span></div><p className="report-location"><span aria-hidden="true">⌖</span> {report.location}</p><div className="report-meta"><span>{report.date}</span><span className="chain-label"><i /> On-chain</span></div></div>
              </article>
            ))}
            {visibleReports.length === 0 && <p className="empty-state">No demo reports match your search.</p>}
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <div><div className="eyebrow">SIMPLE BY DESIGN</div><h2>Good things find their way.</h2></div>
          <div className="how-steps"><div><span>01</span><h3>Share a report</h3><p>Add basic details about the item and where it was lost or found.</p></div><div><span>02</span><h3>Community looks</h3><p>People nearby can review reports and offer help.</p></div><div><span>03</span><h3>Make the match</h3><p>The owner and finder coordinate the item's return.</p></div></div>
        </section>
      </main>
      <footer><a className="brand footer-brand" href="#top"><span className="brand-mark">f</span><span>findly</span></a><span>Made for the things that matter.</span><span className="footer-chain"><i /> Built on community</span></footer>
    </div>
  )
}

export default App
