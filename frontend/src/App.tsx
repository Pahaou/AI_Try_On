import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { Heart, Search, ShoppingBag, Sparkles } from 'lucide-react';
import { TryOnPage } from './pages/TryOnPage';
import { api } from './services/api';
import type { Product } from './types/catalog';
import { formatPrice } from './utils/format';

function Home() {
  const [products, setProducts] = useState<Product[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [query, setQuery] = useState('');
  useEffect(() => { api.get('/products').then(r => setProducts(r.data.items)).catch(() => setError('Chưa kết nối được catalog. Hãy khởi động API và PostgreSQL.')).finally(() => setLoading(false)); }, []);
  const filtered = products.filter(p => p.name.toLowerCase().includes(query.toLowerCase()));
  return <main><div className="announcement">Vẻ đẹp của bạn, theo cách của bạn</div><header className="header"><Link className="brand" to="/">MAI BEAUTY</Link><nav><a href="#products">Sản phẩm</a><a href="#studio">Beauty Studio</a></nav><div className="actions"><button aria-label="Yêu thích"><Heart /></button><button aria-label="Giỏ hàng"><ShoppingBag /></button></div></header>
    <section className="hero"><div className="hero-copy"><span className="eyebrow">MAKEUP, MADE PERSONAL</span><h1>Tìm sắc màu<br/>thật là bạn.</h1><p>Khám phá bảng màu được tuyển chọn và trải nghiệm sắc son theo cách riêng của bạn.</p><div className="hero-actions"><a className="button primary" href="#products">Khám phá sắc son</a><Link className="button secondary" to="/try-on"><Sparkles size={17}/> Thử son ảo</Link></div></div><div className="hero-art" aria-label="Bảng màu son được tuyển chọn"><div className="sun"></div><div className="lipstick"><i></i><b></b></div><div className="art-caption">COLOR THAT FEELS LIKE YOU<br/><small>COLLECTION 01 — EVERYDAY, ELEVATED</small></div></div></section>
    <section id="products" className="products"><span className="eyebrow">COLOR EDIT</span><h2>Sắc son được yêu thích</h2><label className="search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm sản phẩm"/></label>{loading?<p>Đang tải sản phẩm…</p>:error?<p role="status">{error}</p>:filtered.length===0?<p>Chưa có sản phẩm phù hợp.</p>:<div className="product-grid">{filtered.map(p=><article className="product" key={p.id}><div className="product-swatch" style={{background:p.shades[0]?.hexColor??'#e6d4cc'}}><span>{p.shades.length} sắc màu</span></div><small>{p.brand.name}</small><h3>{p.name}</h3><p>{formatPrice(p.price)}</p><div className="swatches">{p.shades.map(s=><i key={s.id} title={s.name} style={{background:s.hexColor}}/>)}</div></article>)}</div>}</section>
    <section id="studio" className="intro"><span className="eyebrow">YOUR BEAUTY, YOUR WAY</span><h2>Thử trước. Yêu sau.</h2><p>Khám phá sắc son phù hợp với bạn trong Beauty Studio.</p><Link className="button primary" to="/try-on">Bắt đầu trải nghiệm</Link></section></main>;
}
export default function App() { return <Routes><Route path="/" element={<Home/>}/><Route path="/try-on" element={<TryOnPage/>}/></Routes>; }
