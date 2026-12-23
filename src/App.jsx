import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, getDocs, updateDoc, doc, query, orderBy, getDoc } from 'firebase/firestore';
import { Search, Scissors } from 'lucide-react';

const firebaseConfig = {
  apiKey: "AIzaSyA7MS78WK4-C-62x0JjXCopiYv5JQjAi_c",
  authDomain: "https://firebaseapp.com",
  projectId: "yours-selection-tailor",
  storageBucket: "yours-selection-tailor.firebasestorage.app",
  messagingSenderId: "504572207646",
  appId: "1:504572207646:web:e4580299dacd66434cc40f",
  measurementId: "G-40C6D7QMM4b"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

export default function App() {
  const [orders, setOrders] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);

  const [sharedOrder, setSharedOrder] = useState(null);
  const [viewingPhoto, setViewingPhoto] = useState(false);

  const initialForm = {
    billNo: '', orderDate: new Date().toISOString().split('T')[0], deliveryDate: '', customerName: '', phone: '',
    s_length: '', s_shoulder: '', s_sleeveLen: '', s_sleeveLoose: '', s_chest: '', s_frontLoose: '', s_collar: '', s_cuff: '',
    s_collarModel: 'Normal Collar', s_patti: 'Inside', s_cut: 'Straight Cut', s_shoulderModel: 'Normal', s_stitch: 'Single',
    p_length: '', p_kneeLen: '', p_waist: '', p_seatLoose: '', p_fork: '', p_thighTight: '', p_thighLoose: '', p_kneeLoose: '', p_bottom: '',
    p_pleat: 'No Pleat', p_frontPocket: 'Cross Pocket', p_backPocket: '1', p_sideStitch: 'No Stitch', p_bottomFold: 'Normal',
    shirtQty: 0, shirtRate: 0, pantQty: 0, pantRate: 0, advance: 0, photoData: ''
  };

  const [form, setForm] = useState(initialForm);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const photoOrderId = params.get('photo');
    if (photoOrderId) {
      setViewingPhoto(true);
      getDoc(doc(db, 'orders', photoOrderId)).then((snap) => {
        if (snap.exists()) {
          setSharedOrder(snap.data());
        } else {
          setSharedOrder('not_found');
        }
      }).catch(() => setSharedOrder('not_found'));
    } else {
      fetchOrders();
    }
  }, []);

  const fetchOrders = async () => {
    try {
      const q = query(collection(db, 'orders'), orderBy('billNo', 'desc'));
      const snap = await getDocs(q);
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setOrders(list);
      if (!editingId) setForm(prev => ({ ...prev, billNo: String(list.length + 1).padStart(3, '0') }));
    } catch (e) { console.error(e); }
  };

  const shirtTotal = Number(form.shirtQty) * Number(form.shirtRate);
  const pantTotal = Number(form.pantQty) * Number(form.pantRate);
  const grandTotal = shirtTotal + pantTotal;
  const balance = grandTotal - Number(form.advance);

  const handleChange = (e) => { const { name, value } = e.target; setForm(prev => ({ ...prev, [name]: value })); };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = 500 / img.width;
        canvas.width = 500; canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        setForm(prev => ({ ...prev, photoData: canvas.toDataURL('image/jpeg', 0.6) }));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };
  const sendWhatsAppWithId = (orderId) => {
    const cleanPh = (form.phone || "").replace(/\D/g, "");
    if (cleanPh.length < 10) { alert("Please enter a valid 10-digit phone number!"); return; }
    const waPh = cleanPh.length === 10 ? "91" + cleanPh : cleanPh;
    
    let photoText = '';
    if (form.photoData && orderId) {
      const photoLink = `${window.location.origin}/?photo=${orderId}`;
      photoText = `\n*Sample Cloth Photo:* ${photoLink}`;
    }

    const rawMsg = `*YOURS SELECTION TAILOR*\n1/274, SPM Complex, Salem Main Road, Ariyanoor, Salem - 636308\nPh: 9942229214\n--------------------\n*Bill No:* ${form.billNo}\n*Name:* ${form.customerName}\n*Order Date:* ${form.orderDate}\n*Delivery Date:* ${form.deliveryDate}\n--------------------\nShirts: ${form.shirtQty} x Rs.${form.shirtRate} = Rs.${shirtTotal}\nPants: ${form.pantQty} x Rs.${form.pantRate} = Rs.${pantTotal}\n*Total Amount:* Rs.${grandTotal}\n*Advance Paid:* Rs.${form.advance}\n*Balance Due:* Rs.${balance}${photoText}\nThank you for visiting!`;
    const waBase = ["https:", "", "wa.me", ""].join("/");
    const url = waBase + waPh + "?text=" + encodeURIComponent(rawMsg);
    window.location.href = url;
  };

  const handleSave = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      const dataToSave = { ...form, shirtTotal, pantTotal, grandTotal, balance };
      let currentOrderId = editingId;
      if (editingId) {
        await updateDoc(doc(db, 'orders', editingId), dataToSave);
        setEditingId(null);
      } else {
        const docRef = await addDoc(collection(db, 'orders'), dataToSave);
        currentOrderId = docRef.id;
      }
      sendWhatsAppWithId(currentOrderId);
      setForm(initialForm); fetchOrders();
    } catch (err) { alert('Error: ' + err.message); }
    setLoading(false);
  };

  const handleEdit = (order) => { setForm(order); setEditingId(order.id); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const handleNewFromOld = (order) => {
    setForm({ ...order, billNo: String(orders.length + 1).padStart(3, '0'), orderDate: new Date().toISOString().split('T')[0], deliveryDate: '', advance: 0, photoData: '' });
    setEditingId(null); window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const sendWhatsApp = async () => {
    let targetId = editingId;
    if (!targetId && form.photoData) {
      const existingOrder = orders.find(o => o.billNo === form.billNo && o.customerName === form.customerName);
      if (existingOrder) {
        targetId = existingOrder.id;
      } else {
        try {
          setLoading(true);
          const dataToSave = { ...form, shirtTotal, pantTotal, grandTotal, balance };
          const docRef = await addDoc(collection(db, 'orders'), dataToSave);
          targetId = docRef.id;
          setEditingId(targetId);
          fetchOrders();
        } catch (e) { console.error(e); }
        setLoading(false);
      }
    }
    sendWhatsAppWithId(targetId);
  };

  if (viewingPhoto) {
    return (
      <div style={{ maxWidth: '500px', margin: '20px auto', padding: '16px', fontFamily: 'sans-serif', background: '#f8fafc', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', textAlign: 'center' }}>
        <div style={{ background: '#1e293b', color: '#fff', padding: '15px', borderRadius: '8px', marginBottom: '15px' }}>
          <h2 style={{ margin: 0, fontSize: '20px' }}>YOURS SELECTION TAILOR</h2>
          <p style={{ margin: '5px 0 0', fontSize: '12px', color: '#cbd5e1' }}>1/274, SPM Complex, Salem Main Road, Ariyanoor, Salem - 636308</p>
          <p style={{ margin: '3px 0 0', fontSize: '13px', fontWeight: 'bold', color: '#fbbf24' }}>Ph: 9942229214</p>
        </div>
        {!sharedOrder && <p style={{ color: '#475569', fontWeight: 'bold' }}>Loading Sample Photo...</p>}
        {sharedOrder === 'not_found' && <p style={{ color: '#dc2626', fontWeight: 'bold' }}>Photo not found!</p>}
        {sharedOrder && sharedOrder !== 'not_found' && (
          <div>
            <div style={{ background: '#fff', padding: '10px', borderRadius: '8px', marginBottom: '12px', border: '1px solid #e2e8f0' }}>
              <p style={{ margin: '4px 0', fontSize: '15px' }}><strong>Bill No:</strong> #{sharedOrder.billNo}</p>
              <p style={{ margin: '4px 0', fontSize: '15px' }}><strong>Customer:</strong> {sharedOrder.customerName}</p>
              <p style={{ margin: '4px 0', fontSize: '14px', color: '#475569' }}><strong>Delivery Date:</strong> {sharedOrder.deliveryDate}</p>
            </div>
            {sharedOrder.photoData ? (
              <div>
                <h4 style={{ margin: '10px 0', color: '#1e293b' }}>Sample Cloth Photo</h4>
                <img src={sharedOrder.photoData} alt="Sample Cloth" style={{ width: '100%', borderRadius: '8px', border: '2px solid #cbd5e1' }} />
              </div>
            ) : (
              <p style={{ color: '#64748b' }}>No sample photo attached for this bill.</p>
            )}
          </div>
        )}
      </div>
    );
  }
  const filteredOrders = orders.filter(o => (o.customerName || '').toLowerCase().includes(searchTerm.toLowerCase()) || (o.phone || '').includes(searchTerm) || (o.billNo || '').includes(searchTerm));
  const inputStyle = { width: '100%', padding: '8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '15px', boxSizing: 'border-box', background: '#fff' };
  const labelStyle = { fontSize: '12px', fontWeight: 'bold', color: '#334155', display: 'block', marginBottom: '3px' };
  const sectionStyle = { background: '#fff', padding: '15px', borderRadius: '10px', marginBottom: '15px', boxShadow: '0 2px 5px rgba(0,0,0,0.08)' };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '12px', fontFamily: 'sans-serif', background: '#f1f5f9' }}>
      <div style={{ ...sectionStyle, textAlign: 'center', background: '#1e293b', color: '#fff' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '55px', height: '55px', borderRadius: '50%', background: '#f59e0b', color: '#1e293b', marginBottom: '8px' }}><Scissors size={30} /></div>
        <h1 style={{ margin: 0, fontSize: '22px' }}>YOURS SELECTION TAILOR</h1>
        <p style={{ margin: '5px 0 0', fontSize: '13px', color: '#cbd5e1' }}>1/274, SPM Complex, Salem Main Road, Ariyanoor, Salem - 636308</p>
        <p style={{ margin: '3px 0 0', fontSize: '14px', fontWeight: 'bold', color: '#fbbf24' }}>Phone: 9942229214</p>
      </div>

      <div style={sectionStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Search size={20} color="#64748b" />
          <input type="text" placeholder="Search Name, Phone, or Bill No..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={inputStyle} />
        </div>
        {searchTerm && (
          <div style={{ marginTop: '10px', maxHeight: '220px', overflowY: 'auto' }}>
            {filteredOrders.map(ord => (
              <div key={ord.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px', borderBottom: '1px solid #e2e8f0' }}>
                <div><strong>#{ord.billNo} - {ord.customerName}</strong> ({ord.phone})<div style={{ fontSize: '12px', color: '#64748b' }}>Order: {ord.orderDate} | Del: {ord.deliveryDate} | Bal: Rs.{ord.balance}</div></div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button type="button" onClick={() => handleEdit(ord)} style={{ padding: '6px 10px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '5px', fontWeight: 'bold' }}>Edit</button>
                  <button type="button" onClick={() => handleNewFromOld(ord)} style={{ padding: '6px 10px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: '5px', fontWeight: 'bold' }}>New Bill</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={handleSave}>
        <div style={sectionStyle}>
          <h3 style={{ marginTop: 0, color: '#1e293b', borderBottom: '2px solid #e2e8f0', paddingBottom: '5px' }}>Customer & Order Details</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div><label style={labelStyle}>Bill Number</label><input name="billNo" value={form.billNo} onChange={handleChange} style={inputStyle} required /></div>
            <div><label style={labelStyle}>Phone Number</label><input type="tel" name="phone" value={form.phone} onChange={handleChange} style={inputStyle} required /></div>
            <div style={{ gridColumn: 'span 2' }}><label style={labelStyle}>Customer Name</label><input name="customerName" value={form.customerName} onChange={handleChange} style={inputStyle} required /></div>
            <div><label style={labelStyle}>Order Date</label><input type="date" name="orderDate" value={form.orderDate} onChange={handleChange} style={inputStyle} required /></div>
            <div><label style={labelStyle}>Delivery Date</label><input type="date" name="deliveryDate" value={form.deliveryDate} onChange={handleChange} style={inputStyle} required /></div>
          </div>
        </div>
        <div style={sectionStyle}>
          <h3 style={{ marginTop: 0, color: '#1e293b', borderBottom: '2px solid #e2e8f0', paddingBottom: '5px' }}>Shirt Measurements</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            {[['s_length', 'Length'], ['s_shoulder', 'Shoulder'], ['s_sleeveLen', 'Sleeve Len'], ['s_sleeveLoose', 'Sleeve Loose'], ['s_chest', 'Chest'], ['s_frontLoose', 'Front Loose'], ['s_collar', 'Collar'], ['s_cuff', 'Cuff']].map(([key, label]) => (
              <div key={key}><label style={labelStyle}>{label}</label><input name={key} value={form[key]} onChange={handleChange} style={inputStyle} /></div>
            ))}
          </div>
          <h4 style={{ margin: '15px 0 8px', color: '#0f172a' }}>SHIRT MODEL</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            <div><label style={labelStyle}>Patti</label><select name="s_patti" value={form.s_patti} onChange={handleChange} style={inputStyle}><option value="Inside">Inside</option><option value="Outside">Outside</option></select></div>
            <div><label style={labelStyle}>Stitch</label><select name="s_stitch" value={form.s_stitch} onChange={handleChange} style={inputStyle}><option value="Single">Single</option><option value="Double">Double</option></select></div>
            <div><label style={labelStyle}>Bottom</label><select name="s_cut" value={form.s_cut} onChange={handleChange} style={inputStyle}><option value="Straight Cut">Straight Cut</option><option value="Apple Cut">Apple Cut</option><option value="Side Open">Side Open</option></select></div>
            <div><label style={labelStyle}>Shoulder Model</label><select name="s_shoulderModel" value={form.s_shoulderModel} onChange={handleChange} style={inputStyle}><option value="Normal">Normal</option><option value="V Shoulder">V Shoulder</option><option value="Double V Shoulder">Double V Shoulder</option></select></div>
            <div style={{ gridColumn: 'span 2' }}><label style={labelStyle}>Collar Model</label><select name="s_collarModel" value={form.s_collarModel} onChange={handleChange} style={inputStyle}><option value="Normal Collar">Normal Collar</option><option value="Chinese Collar">Chinese Collar</option></select></div>
          </div>
        </div>

        <div style={sectionStyle}>
          <h3 style={{ marginTop: 0, color: '#1e293b', borderBottom: '2px solid #e2e8f0', paddingBottom: '5px' }}>Pant Measurements</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            {[['p_length', 'Length'], ['p_kneeLen', 'Knee Length'], ['p_waist', 'Waist'], ['p_seatLoose', 'Seat Loose'], ['p_fork', 'Fork'], ['p_thighTight', 'Thigh Tight'], ['p_thighLoose', 'Thigh Loose'], ['p_kneeLoose', 'Knee Loose'], ['p_bottom', 'Bottom']].map(([key, label]) => (
              <div key={key}><label style={labelStyle}>{label}</label><input name={key} value={form[key]} onChange={handleChange} style={inputStyle} /></div>
            ))}
          </div>
          <h4 style={{ margin: '15px 0 8px', color: '#0f172a' }}>PANT MODEL</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            <div><label style={labelStyle}>Pleat</label><select name="p_pleat" value={form.p_pleat} onChange={handleChange} style={inputStyle}><option value="No Pleat">No Pleat</option><option value="1">1</option><option value="2">2</option></select></div>
            <div><label style={labelStyle}>Front Pocket</label><select name="p_frontPocket" value={form.p_frontPocket} onChange={handleChange} style={inputStyle}><option value="Cross Pocket">Cross Pocket</option><option value="Round Pocket">Round Pocket</option><option value="Normal Pocket">Normal Pocket</option></select></div>
            <div><label style={labelStyle}>Back Pocket</label><select name="p_backPocket" value={form.p_backPocket} onChange={handleChange} style={inputStyle}><option value="1">1</option><option value="2">2</option></select></div>
            <div><label style={labelStyle}>Side Stitch</label><select name="p_sideStitch" value={form.p_sideStitch} onChange={handleChange} style={inputStyle}><option value="No Stitch">No Stitch</option><option value="1">1</option><option value="2">2</option></select></div>
            <div style={{ gridColumn: 'span 2' }}><label style={labelStyle}>Bottom Folding</label><select name="p_bottomFold" value={form.p_bottomFold} onChange={handleChange} style={inputStyle}><option value="Normal">Normal</option><option value="1 in">1 in</option><option value="2 in">2 in</option></select></div>
          </div>
        </div>
        <div style={sectionStyle}>
          <h3 style={{ marginTop: 0, color: '#1e293b', borderBottom: '2px solid #e2e8f0', paddingBottom: '5px' }}>Billing & Payment</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '12px' }}>
            <div><label style={labelStyle}>Shirt Qty</label><select name="shirtQty" value={form.shirtQty} onChange={handleChange} style={inputStyle}>{[...Array(11).keys()].map(n => <option key={n} value={n}>{n}</option>)}</select></div>
            <div><label style={labelStyle}>1 Shirt Rate (Rs.)</label><input type="number" name="shirtRate" value={form.shirtRate} onChange={handleChange} style={inputStyle} /></div>
            <div><label style={labelStyle}>Shirt Total (Rs.)</label><input value={shirtTotal} readOnly style={{ ...inputStyle, background: '#e2e8f0', fontWeight: 'bold' }} /></div>
            <div><label style={labelStyle}>Pant Qty</label><select name="pantQty" value={form.pantQty} onChange={handleChange} style={inputStyle}>{[...Array(11).keys()].map(n => <option key={n} value={n}>{n}</option>)}</select></div>
            <div><label style={labelStyle}>1 Pant Rate (Rs.)</label><input type="number" name="pantRate" value={form.pantRate} onChange={handleChange} style={inputStyle} /></div>
            <div><label style={labelStyle}>Pant Total (Rs.)</label><input value={pantTotal} readOnly style={{ ...inputStyle, background: '#e2e8f0', fontWeight: 'bold' }} /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', background: '#fef3c7', padding: '10px', borderRadius: '8px' }}>
            <div><label style={labelStyle}>Grand Total (Rs.)</label><input value={grandTotal} readOnly style={{ ...inputStyle, fontWeight: 'bold', fontSize: '16px' }} /></div>
            <div><label style={labelStyle}>Advance (Rs.)</label><input type="number" name="advance" value={form.advance} onChange={handleChange} style={{ ...inputStyle, fontWeight: 'bold', fontSize: '16px' }} /></div>
            <div><label style={labelStyle}>Balance (Rs.)</label><input value={balance} readOnly style={{ ...inputStyle, fontWeight: 'bold', fontSize: '16px', color: '#dc2626' }} /></div>
          </div>
        </div>

        <div style={sectionStyle}>
          <h3 style={{ marginTop: 0, color: '#1e293b', borderBottom: '2px solid #e2e8f0', paddingBottom: '5px' }}>Sample Cloth Photo</h3>
          <input type="file" accept="image/*" capture="environment" onChange={handlePhotoUpload} style={inputStyle} />
          {form.photoData && (<div style={{ marginTop: '10px', textAlign: 'center' }}><img src={form.photoData} alt="Cloth Sample" style={{ maxWidth: '100%', maxHeight: '220px', borderRadius: '8px', border: '1px solid #cbd5e1' }} /></div>)}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '30px' }}>
          <button type="submit" disabled={loading} style={{ padding: '13px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '15px' }}>{loading ? 'Saving...' : (editingId ? 'Update & WhatsApp' : 'Save & WhatsApp')}</button>
          <button type="button" onClick={() => window.print()} style={{ padding: '13px', background: '#1e293b', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '15px' }}>Print Bill</button>
          <button type="button" onClick={sendWhatsApp} style={{ padding: '13px', background: '#25D366', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 'bold', fontSize: '15px' }}>WhatsApp Bill</button>
        </div>
      </form>
    </div>
  );
}
