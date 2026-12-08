const express = require('express');
const app = express();
app.use(express.json({ limit: '50mb' }));

let orders = [];
let seq = 1;

app.post('/api/order', (req, res) => {
  const { amount, payType } = req.body;
  if (!amount || Number(amount) <= 0) return res.status(400).json({ error: '金额无效' });
  const order = {
    id: 'ORD' + Date.now() + seq++,
    amount: Number(amount).toFixed(2),
    payType: payType || '微信',
    qr: '',
    status: 'pending_qr',
    createdAt: new Date().toLocaleString('zh-CN')
  };
  orders.unshift(order);
  res.json(order);
});

app.get('/api/orders', (req, res) => res.json(orders.slice(0, 50)));

app.post('/api/order/:id/qr', (req, res) => {
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: '订单不存在' });
  order.qr = req.body.qr;
  order.status = 'waiting';
  res.json(order);
});

app.post('/api/order/:id/paid', (req, res) => {
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: '订单不存在' });
  order.status = 'paid';
  res.json(order);
});

app.get('/api/order/:id', (req, res) => {
  const order = orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: '订单不存在' });
  res.json(order);
});

// 顾客下单页面
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html><html lang="zh"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>下单</title>
    <style>body{font-family:sans-serif;background:#f2f4f7;display:flex;justify-content:center;padding:40px 20px} .card{background:#fff;width:100%;max-width:380px;border-radius:16px;padding:28px;box-shadow:0 8px 30px rgba(0,0,0,.08)} h2{text-align:center} label{display:block;font-size:13px;color:#666;margin:14px 0 6px} input,select{width:100%;box-sizing:border-box;padding:10px;font-size:16px;border:1px solid #ddd;border-radius:8px} button{width:100%;padding:14px;font-size:16px;font-weight:600;border:none;border-radius:10px;cursor:pointer;margin-top:18px;background:#3b82f6;color:#fff} .big{font-size:28px;font-weight:700;color:#1d4ed8;text-align:center;margin-top:10px} .hint{font-size:13px;color:#888;text-align:center;margin-top:10px} .qr-box img{width:200px;height:200px;display:block;margin:0 auto;border-radius:8px}</style></head>
    <body><div class="card"><h2>顾客下单</h2><div id="form"><label>金额（HKD）</label><input id="amount" type="number" value="1000"><label>支付方式</label><select id="payType"><option>微信</option><option>支付宝</option><option>AlipayHK</option></select><button onclick="submitOrder()">提交订单</button></div>
    <div id="payArea" style="display:none"><div class="hint">应付金额</div><div class="big" id="amtShow"></div><div class="hint" id="statusText">等待商家配置...</div><div class="qr-box" id="qrBox"></div></div></div>
    <script>let cid=null;async function submitOrder(){const amount=document.getElementById('amount').value;const payType=document.getElementById('payType').value;if(!amount||amount<=0)return alert('请输入金额');const r=await fetch('/api/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({amount,payType})});const o=await r.json();cid=o.id;document.getElementById('form').style.display='none';document.getElementById('payArea').style.display='block';document.getElementById('amtShow').textContent=o.amount+' HKD';poll();}async function poll(){if(!cid)return;const r=await fetch('/api/order/'+cid);const o=await r.json();if(o.status==='pending_qr'){document.getElementById('statusText').textContent='等待商家配置...'}else if(o.status==='waiting'){document.getElementById('statusText').textContent='请扫码付款';const box=document.getElementById('qrBox');if(box.innerHTML===''){if(o.qr.startsWith('data:image')){box.innerHTML='<img src="'+o.qr+'">'}else{box.innerHTML='<a href="'+o.qr+'" target="_blank" style="display:block;text-align:center;padding:10px;background:#3b82f6;color:#fff;border-radius:8px;text-decoration:none;margin-top:10px">点击打开付款链接</a>'}}}else if(o.status==='paid'){document.getElementById('statusText').textContent='✅ 支付成功';document.getElementById('statusText').style.color='#16a34a';return}setTimeout(poll,1500)}</script></body></html>
  `);
});

// 商家收银台页面
app.get('/cashier', (req, res) => {
  res.send(`
    <!DOCTYPE html><html lang="zh"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>收银台</title>
    <style>body{font-family:sans-serif;background:#f2f4f7;padding:20px} .list{max-width:760px;margin:0 auto} .order{background:#fff;border-radius:12px;padding:16px;margin-bottom:14px;box-shadow:0 4px 16px rgba(0,0,0,.06)} .row{display:flex;justify-content:space-between;align-items:center} .amt{font-size:22px;font-weight:700;color:#1d4ed8} .meta{font-size:12px;color:#888} .tag{font-size:12px;padding:3px 8px;border-radius:6px;font-weight:600} .tag.pending{background:#fef3c7;color:#b45309} .tag.waiting{background:#dbeafe;color:#1d4ed8} .tag.paid{background:#dcfce7;color:#16a34a} input[type=text]{padding:10px;border:1px solid #ddd;border-radius:8px;width:100%;box-sizing:border-box;margin-top:10px} button{padding:10px 16px;border:none;border-radius:8px;cursor:pointer;font-weight:600;background:#3b82f6;color:#fff;margin-top:8px} button.ok{background:#16a34a}</style></head>
    <body><div class="list" id="list"><div style="text-align:center;color:#999;padding:40px">暂无订单</div></div>
    <script>async function load(){const r=await fetch('/api/orders');const orders=await r.json();const list=document.getElementById('list');if(!orders.length){list.innerHTML='<div style="text-align:center;color:#999;padding:40px">暂无订单</div>';return}let html='';orders.forEach(o=>{const tagText=o.status==='pending_qr'?'待配置':o.status==='waiting'?'待付款':'已付款';const tagClass=o.status==='pending_qr'?'pending':o.status==='waiting'?'waiting':'paid';html+='<div class="order"><div class="row"><div><div class="amt">'+o.amount+' HKD</div><div class="meta">'+o.payType+' · '+o.id+'</div></div><span class="tag '+tagClass+'">'+tagText+'</span></div>';if(o.status==='pending_qr'){html+='<input type="text" placeholder="粘贴付款链接，或选择本地图片" id="qr-'+o.id+'"><div style="margin-top:6px;font-size:12px;color:#888">上传图片：<input type="file" accept="image/*" id="file-'+o.id+'"></div><button onclick="sendQr(\''+o.id+'\')">发给顾客</button>'}else if(o.status==='waiting'){html+='<button class="ok" onclick="markPaid(\''+o.id+'\')">确认已收款</button>'}html+='</div>'});list.innerHTML=html}async function sendQr(id){const input=document.getElementById('qr-'+id);const fileInput=document.getElementById('file-'+id);if(fileInput.files.length>0){const reader=new FileReader();reader.onload=async e=>{await fetch('/api/order/'+id+'/qr',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({qr:e.target.result})});load()};reader.readAsDataURL(fileInput.files[0])}else if(input.value.trim()){await fetch('/api/order/'+id+'/qr',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({qr:input.value.trim()})});load()}else alert('请输入链接或选图')}async function markPaid(id){await fetch('/api/order/'+id+'/paid',{method:'POST'});load()}load();setInterval(load,2000)</script></body></html>
  `);
});

app.listen(process.env.PORT || 3000, () => {
  console.log('✅ 服务已启动');
});
