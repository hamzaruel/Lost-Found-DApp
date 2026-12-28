import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { BrowserProvider, Contract, JsonRpcProvider } from 'ethers'
import {
  LOCAL_CHAIN_ID,
  LOCAL_RPC_URL,
  LOST_FOUND_ABI,
  LOST_FOUND_ADDRESS,
} from './contracts/contractConfig'
import './App.css'

const statusLabels = ['Open', 'Claim pending', 'Resolved', 'Cancelled']
const categoryIcons = { Electronics: '🎧', Accessories: '🔑', Documents: '📄' }

function mapContractReport(report) {
  const kind = Number(report.kind)
  const status = Number(report.status)
  return {
    id: Number(report.id),
    type: kind === 0 ? 'Lost' : 'Found',
    category: report.category,
    title: report.title,
    location: report.locationArea,
    date: new Date(Number(report.createdAt) * 1000).toLocaleString(),
    mark: categoryIcons[report.category] ?? (kind === 0 ? '🔎' : '📦'),
    tone: kind === 0 ? 'lavender' : 'mint',
    status: statusLabels[status] ?? 'Unknown',
  }
}

function App() {
  const [search, setSearch] = useState('')
  const [reports, setReports] = useState([])
  const [isLoadingReports, setIsLoadingReports] = useState(true)
  const [reportsError, setReportsError] = useState('')
  const [walletAddress, setWalletAddress] = useState('')
  const [walletChainId, setWalletChainId] = useState(null)
  const [walletNotice, setWalletNotice] = useState('')
  const [isConnecting, setIsConnecting] = useState(false)
  const [reportKind, setReportKind] = useState('Lost')
  const [reportTitle, setReportTitle] = useState('')
  const [reportCategory, setReportCategory] = useState('Electronics')
  const [reportLocation, setReportLocation] = useState('')
  const [formMessage, setFormMessage] = useState('')
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)

  useEffect(() => {
    let isActive = true
    async function loadReports() {
      try {
        const provider = new JsonRpcProvider(LOCAL_RPC_URL)
        const network = await provider.getNetwork()
        if (Number(network.chainId) !== LOCAL_CHAIN_ID) {
          throw new Error('The local node is using a different chain ID.')
        }
        const contract = new Contract(LOST_FOUND_ADDRESS, LOST_FOUND_ABI, provider)
        const contractReports = await contract.getAllReports()
        if (isActive) setReports(contractReports.map(mapContractReport))
      } catch {
        if (isActive) {
          setReportsError('Could not load reports. Make sure the local Hardhat node is running and the contract is deployed.')
        }
      } finally {
        if (isActive) setIsLoadingReports(false)
      }
    }
    loadReports()
    return () => { isActive = false }
  }, [])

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
      setWalletNotice(chainId === LOCAL_CHAIN_ID
        ? 'Wallet connected to the local Hardhat network.'
        : `Wallet connected. Switch to the local Hardhat network (chain ID ${LOCAL_CHAIN_ID}).`)
    } catch (error) {
      setWalletNotice(error?.code === 4001
        ? 'Wallet connection was cancelled.'
        : 'Unable to connect wallet. Please try again.')
    } finally {
      setIsConnecting(false)
    }
  }

  async function submitReport(event) {
    event.preventDefault()
    setFormMessage('')
    if (!window.ethereum || !walletAddress) {
      setFormMessage('Connect your wallet before submitting a report.')
      return
    }
    setIsSubmittingReport(true)
    try {
      const provider = new BrowserProvider(window.ethereum)
      const network = await provider.getNetwork()
      if (Number(network.chainId) !== LOCAL_CHAIN_ID) {
        setFormMessage(`Switch to the local Hardhat network (chain ID ${LOCAL_CHAIN_ID}).`)
        return
      }
      const signer = await provider.getSigner()
      const contract = new Contract(LOST_FOUND_ADDRESS, LOST_FOUND_ABI, signer)
      const transaction = await contract.createReport(
        reportKind === 'Lost' ? 0n : 1n,
        reportTitle.trim(),
        reportCategory,
        reportLocation.trim(),
      )
      setFormMessage('Waiting for transaction confirmation...')
      await transaction.wait()
      const contractReports = await contract.getAllReports()
      setReports(contractReports.map(mapContractReport))
      setReportTitle('')
      setReportLocation('')
      setFormMessage('Report submitted to the local blockchain.')
    } catch (error) {
      setFormMessage(error?.code === 4001
        ? 'Transaction request was cancelled.'
        : error?.reason || 'Transaction failed. Check your wallet and the local Hardhat node.')
    } finally {
      setIsSubmittingReport(false)
    }
  }

  const shortWalletAddress = walletAddress
    ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
    : ''
  const visibleReports = reports.filter((report) =>
    `${report.title} ${report.location} ${report.category}`.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="Findly home">
          <span className="brand-mark">f</span><span>findly</span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} to="/">Home</NavLink>
          <NavLink className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} to="/reports">Browse reports</NavLink>
          <NavLink className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} to="/how-it-works">How it works</NavLink>
        </nav>
        <div className="header-actions">
          <Link className="header-report-link" to="/report">Create report</Link>
          <button className="wallet-button" type="button" onClick={connectWallet} disabled={isConnecting}>
            <span className={`wallet-dot ${walletAddress ? 'connected' : ''}`} />
            {isConnecting ? 'Connecting...' : walletAddress ? shortWalletAddress : 'Connect wallet'}
          </button>
        </div>
      </header>
      {walletNotice && <p className={`wallet-notice ${walletChainId === LOCAL_CHAIN_ID ? 'success' : 'warning'}`} role="status">{walletNotice}</p>}
      <main id="top">
        <Routes>
          <Route path="/" element={<HomePage reportCount={reports.length} />} />
          <Route path="/reports" element={<ReportsPage search={search} setSearch={setSearch} reports={reports} visibleReports={visibleReports} isLoadingReports={isLoadingReports} reportsError={reportsError} />} />
          <Route path="/report" element={<CreateReportPage reportKind={reportKind} setReportKind={setReportKind} reportCategory={reportCategory} setReportCategory={setReportCategory} reportTitle={reportTitle} setReportTitle={setReportTitle} reportLocation={reportLocation} setReportLocation={setReportLocation} walletAddress={walletAddress} walletChainId={walletChainId} submitReport={submitReport} formMessage={formMessage} isSubmittingReport={isSubmittingReport} />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <footer>
        <Link className="brand footer-brand" to="/"><span className="brand-mark">f</span><span>findly</span></Link>
        <span>Made for the things that matter.</span><span className="footer-chain"><i /> Built on community</span>
      </footer>
    </div>
  )
}

function HomePage({ reportCount }) {
  return <>
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow"><span /> COMMUNITY POWERED · ON-CHAIN</div>
        <h1>Lost something?<br /><span>Let's find it.</span></h1>
        <p className="hero-description">A little help from your community can bring your important things back home.</p>
        <div className="hero-actions">
          <Link className="primary-button" to="/reports">Explore reports <span aria-hidden="true">↗</span></Link>
          <Link className="text-button" to="/report">Report an item <span aria-hidden="true">＋</span></Link>
          <Link className="text-button" to="/how-it-works">See how it works <span aria-hidden="true">↓</span></Link>
        </div>
        <div className="community-note"><span className="avatar-stack"><i>🌼</i><i>🧢</i><i>🪴</i></span><span>Neighbors helping neighbors, one item at a time.</span></div>
      </div>
      <div className="hero-art" aria-label="Illustration of a found item">
        <div className="art-sun" /><div className="art-note note-one">FOUND IT! <span>✦</span></div>
        <div className="art-card"><div className="art-card-top"><span>GOOD THINGS</span><span>№ 024</span></div><div className="art-bag">👜</div><div className="art-card-bottom"><span>the little things<br />find their way</span><b>↗</b></div></div>
        <div className="art-spark spark-one">✳</div><div className="art-spark spark-two">✦</div><div className="art-note note-two">BACK TO YOU <span>♥</span></div><div className="art-ground" />
      </div>
    </section>
    <section className="stats-row" aria-label="Community activity">
      <div><strong>{reportCount}</strong><span>reports on this chain</span></div><div><strong>Local</strong><span>Hardhat network</span></div><div><strong>100%</strong><span>community powered</span></div><p>Small acts. Big relief.</p>
    </section>
  </>
}

function CreateReportPage({ reportKind, setReportKind, reportCategory, setReportCategory, reportTitle, setReportTitle, reportLocation, setReportLocation, walletAddress, walletChainId, submitReport, formMessage, isSubmittingReport }) {
  return <section className="create-section route-section">
    <div className="eyebrow">ADD TO THE COMMUNITY BOARD</div><h1 className="page-title">Share a lost or found item</h1>
    <p className="page-intro">Add a few details to help the community identify and return an item.</p>
    <form className="report-form" onSubmit={submitReport}>
      <label className="report-field"><span>Report type</span><select value={reportKind} onChange={(event) => setReportKind(event.target.value)}><option value="Lost">Lost item</option><option value="Found">Found item</option></select></label>
      <label className="report-field"><span>Category</span><select value={reportCategory} onChange={(event) => setReportCategory(event.target.value)}><option>Electronics</option><option>Accessories</option><option>Documents</option><option>Other</option></select></label>
      <label className="report-field"><span>Item title</span><input value={reportTitle} onChange={(event) => setReportTitle(event.target.value)} placeholder="For example, black wireless headphones" maxLength={100} required /></label>
      <label className="report-field"><span>Area or public place</span><input value={reportLocation} onChange={(event) => setReportLocation(event.target.value)} placeholder="For example, Central Library, Lahore" maxLength={100} required /></label>
      <div className="report-form-actions"><p className="form-hint">{!walletAddress ? 'Connect your wallet to submit a report.' : walletChainId === LOCAL_CHAIN_ID ? 'Your wallet is connected to Hardhat Local.' : `Switch your wallet to Hardhat Local (chain ID ${LOCAL_CHAIN_ID}).`}</p><button className="primary-button" type="submit" disabled={isSubmittingReport}>{isSubmittingReport ? 'Submitting...' : 'Submit report'}</button></div>
      {formMessage && <p className="form-message" role="status">{formMessage}</p>}
    </form>
  </section>
}

function ReportsPage({ search, setSearch, reports, visibleReports, isLoadingReports, reportsError }) {
  return <section className="reports-section route-section">
    <div className="section-heading"><div><div className="eyebrow">THE COMMUNITY BOARD</div><h1 className="page-title">Recently reported</h1></div><Link className="primary-button" to="/report">Create a report <span aria-hidden="true">+</span></Link></div>
    <label className="search-box"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search an item, place, or category..." aria-label="Search reports" /><kbd>Ctrl K</kbd></label>
    <div className="report-grid">
      {isLoadingReports && <p className="empty-state">Loading reports from the local blockchain...</p>}
      {!isLoadingReports && reportsError && <p className="empty-state" role="alert">{reportsError}</p>}
      {!isLoadingReports && !reportsError && visibleReports.length === 0 && <p className="empty-state">{reports.length === 0 ? 'No reports have been added to the local blockchain yet.' : 'No reports match your search.'}</p>}
      {!isLoadingReports && !reportsError && visibleReports.map((report) => <article className="report-card" key={report.id}><div className={`item-art ${report.tone}`}><span className="item-emoji">{report.mark}</span><span className={`status-pill ${report.type.toLowerCase()}`}>{report.type}</span><span className="item-category">{report.category}</span></div><div className="report-info"><div className="report-title-row"><h3>{report.title}</h3><span className="report-arrow" aria-hidden="true">↗</span></div><p className="report-location"><span aria-hidden="true">⌖</span> {report.location}</p><div className="report-meta"><span>{report.date}</span><span className="chain-label"><i /> {report.status}</span></div></div></article>)}
    </div>
  </section>
}

function HowItWorksPage() {
  return <section className="how-section route-section"><div><div className="eyebrow">SIMPLE BY DESIGN</div><h1 className="page-title">Good things find their way.</h1><p className="page-intro">A community-powered way to share information about lost and found items.</p></div><div className="how-steps"><div><span>01</span><h3>Share a report</h3><p>Add basic details about the item and where it was lost or found.</p></div><div><span>02</span><h3>Community looks</h3><p>People nearby can review reports and offer help.</p></div><div><span>03</span><h3>Make the match</h3><p>The owner and finder coordinate the item's return.</p></div></div></section>
}

function NotFoundPage() {
  return <section className="route-section not-found"><div className="eyebrow">404 · PAGE NOT FOUND</div><h1 className="page-title">We couldn't find that page.</h1><Link className="primary-button" to="/">Back to home</Link></section>
}

export default App
