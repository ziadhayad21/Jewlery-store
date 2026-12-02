// Aurelia Jewelry - storefront connected to Supabase (database, auth, row level security).
const CATS = ["Rings","Necklaces","Bracelets","Earrings"];
const STATUSES = ["Pending","Confirmed","Shipped","Delivered"];
const SHIP = 60, FREE_OVER = 2000;
const sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY);

const $ = s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const egp=n=>"EGP "+Number(n).toLocaleString("en-US");
const lget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};

let products=[], cart=lget("aur_cart",[]), user=null, profile=null;
const find=id=>products.find(p=>p.id==id);
const isAdmin=()=>profile&&profile.role=="admin";

async function loadProducts(){
 const {data,error}=await sb.from("products").select("*").order("id");
 if(error){toast("Could not load products");return}
 products=data.map(p=>({...p,price:Number(p.price),desc:p.descr}));
 cart=cart.filter(l=>find(l.id)); persistCart();
}
async function loadAuth(){
 const {data:{session}}=await sb.auth.getSession(); user=session?.user||null; profile=null;
 if(user){const {data}=await sb.from("profiles").select("*").eq("id",user.id).maybeSingle();profile=data}
 $("#acctt").textContent=user?(profile?.name||"Account"):"Account";
}

function art(p){
 const g={Rings:'<circle cx="100" cy="112" r="38" fill="none" stroke="#b8923f" stroke-width="8"/><polygon points="100,52 116,74 84,74" fill="#fff" stroke="#b8923f" stroke-width="3"/>',
 Necklaces:'<path d="M45 55 Q100 175 155 55" fill="none" stroke="#b8923f" stroke-width="5" stroke-dasharray="2 6" stroke-linecap="round"/><circle cx="100" cy="133" r="10" fill="#b8923f"/>',
 Bracelets:'<ellipse cx="100" cy="100" rx="55" ry="32" fill="none" stroke="#b8923f" stroke-width="10"/><ellipse cx="100" cy="100" rx="55" ry="32" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 8"/>',
 Earrings:'<path d="M70 55V108M130 55V108" stroke="#b8923f" stroke-width="3"/><circle cx="70" cy="124" r="15" fill="#fff" stroke="#b8923f" stroke-width="3"/><circle cx="130" cy="124" r="15" fill="#fff" stroke="#b8923f" stroke-width="3"/>'}[p.cat]||"";
 if(p.img) return `<img src="${esc(p.img)}" alt="${esc(p.name)}" style="width:100%;height:100%;object-fit:cover" onerror="this.style.display='none'">`;
 return `<svg viewBox="0 0 200 200" width="100%" height="100%"><rect width="200" height="200" fill="${p.color}"/>${g}</svg>`;
}
function card(p){const out=p.stock<=0;
 return `<div class="card"><a class="img" href="#/product/${p.id}">${art(p)}${out?'<span class="tag">SOLD OUT</span>':p.best?'<span class="tag">BEST SELLER</span>':''}</a>
 <small>${p.cat}</small><h4><a href="#/product/${p.id}">${esc(p.name)}</a></h4><div class="price">${egp(p.price)}</div>
 <button class="btn line small" ${out?"disabled":""} onclick="addToCart(${p.id},1)">${out?"Sold out":"Add to bag"}</button></div>`}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove("show"),2400)}
function persistCart(){localStorage.setItem("aur_cart",JSON.stringify(cart));$("#count").textContent=cart.reduce((a,l)=>a+l.qty,0)}
function addToCart(id,qty){const p=find(id);if(!p||p.stock<=0)return;const l=cart.find(x=>x.id==id);const cur=l?l.qty:0;
 if(cur+qty>p.stock){toast("Only "+p.stock+" in stock");return}
 if(l)l.qty+=qty;else cart.push({id:+id,qty});persistCart();toast("Added to your bag")}
function setQty(id,d){const l=cart.find(x=>x.id==id),p=find(id);if(!l)return;const n=l.qty+d;
 if(n<1){cart=cart.filter(x=>x.id!=id)}else if(n>p.stock){toast("Only "+p.stock+" in stock");return}else l.qty=n;persistCart();route()}
function rmLine(id){cart=cart.filter(x=>x.id!=id);persistCart();route()}
function totals(){const sub=cart.reduce((a,l)=>a+(find(l.id)?.price||0)*l.qty,0);const ship=!cart.length||sub>=FREE_OVER?0:SHIP;return{sub,ship,total:sub+ship}}

const views={};
views.home=()=>`<div class="hero"><div><div class="eyebrow">NEW COLLECTION</div><h1>Timeless pieces,<br>made to be worn daily.</h1><p>Gold-plated and sterling silver jewelry, designed in Egypt.</p><a class="btn" href="#/shop">Shop the collection</a></div>
<div class="pic"><svg width="260" height="260" viewBox="0 0 200 200"><circle cx="100" cy="115" r="50" fill="none" stroke="#b8923f" stroke-width="9"/><polygon points="100,38 122,68 78,68" fill="#fff" stroke="#b8923f" stroke-width="4"/></svg></div></div>
<section><h2>Shop by category</h2><div class="cats">${CATS.map(c=>`<a class="cat" href="#/shop/${c}">${c}</a>`).join("")}</div></section>
<section style="background:#fff"><h2>Best sellers</h2><div class="grid">${products.filter(p=>p.best).slice(0,4).map(card).join("")}</div></section>
<div class="perks"><div>14-DAY RETURNS</div><div>GIFT PACKAGING</div><div>CASH ON DELIVERY</div></div>`;

let shopState={q:"",sort:"new"};
function filtered(cat){let l=products.filter(p=>(!cat||p.cat==cat)&&p.name.toLowerCase().includes(shopState.q.toLowerCase()));
 if(shopState.sort=="lo")l.sort((a,b)=>a.price-b.price);if(shopState.sort=="hi")l.sort((a,b)=>b.price-a.price);return l}
function shopGrid(l){return l.length?`<div class="grid">${l.map(card).join("")}</div>`:`<div class="empty">No products found.</div>`}
function shopList(cat){$("#list").innerHTML=shopGrid(filtered(cat))}
views.shop=(cat)=>`<div class="wrap"><h2>${cat||"All jewelry"}</h2><div class="bar"><div class="chips"><a class="chip ${!cat?"on":""}" href="#/shop">All</a>${CATS.map(c=>`<a class="chip ${cat==c?"on":""}" href="#/shop/${c}">${c}</a>`).join("")}</div>
 <div class="chips"><input id="q" placeholder="Search..." value="${esc(shopState.q)}" oninput="shopState.q=this.value;shopList('${cat||""}')"><select onchange="shopState.sort=this.value;shopList('${cat||""}')"><option value="new">Sort: Featured</option><option value="lo" ${shopState.sort=="lo"?"selected":""}>Price: low to high</option><option value="hi" ${shopState.sort=="hi"?"selected":""}>Price: high to low</option></select></div></div>
 <div id="list">${shopGrid(filtered(cat))}</div></div>`;

let pq=1;
views.product=id=>{const p=find(id);if(!p)return `<div class="empty">Product not found. <a href="#/shop">Back to shop</a></div>`;
 const rel=products.filter(x=>x.cat==p.cat&&x.id!=p.id).slice(0,4);
 return `<div class="wrap"><div class="crumbs"><a href="#/shop">Shop</a> / <a href="#/shop/${p.cat}">${p.cat}</a> / ${esc(p.name)}</div>
 <div class="prod"><div class="img">${art(p)}</div><div><small>${p.cat}</small><h1>${esc(p.name)}</h1><div class="price">${egp(p.price)}</div><p>${esc(p.desc)}</p>
 <div class="muted">${p.stock>0?(p.stock<=5?"Only "+p.stock+" left":"In stock"):"Sold out"}</div>
 <div class="row"><div class="qty"><button onclick="pq=Math.max(1,pq-1);$('#pq').textContent=pq">−</button><span id="pq">${pq=1}</span><button onclick="pq=Math.min(${p.stock},pq+1);$('#pq').textContent=pq">+</button></div>
 <button class="btn" ${p.stock<=0?"disabled":""} onclick="addToCart(${p.id},pq)">${p.stock>0?"Add to bag":"Sold out"}</button></div>
 <p class="muted" style="line-height:2">Cash on delivery · 14-day returns · Gift packaging included</p></div></div>
 ${rel.length?`<h2 style="margin-top:60px">You may also like</h2><div class="grid">${rel.map(card).join("")}</div>`:""}</div>`};

views.cart=()=>{if(!cart.length)return `<div class="wrap"><h2>Your bag</h2><div class="empty">Your bag is empty.<br><br><a class="btn" href="#/shop">Continue shopping</a></div></div>`;
 const t=totals();
 return `<div class="wrap"><h2>Your bag</h2><div class="two"><div class="lines">${cart.map(l=>{const p=find(l.id);return `<div class="line"><div class="img">${art(p)}</div><div><b>${esc(p.name)}</b><div class="muted">${egp(p.price)}</div></div>
 <div class="qty"><button onclick="setQty(${p.id},-1)">−</button><span>${l.qty}</span><button onclick="setQty(${p.id},1)">+</button></div><div><span class="price">${egp(p.price*l.qty)}</span> <button class="x" onclick="rmLine(${p.id})">Remove</button></div></div>`}).join("")}</div>
 <div class="box"><h3>Order summary</h3><div class="sum"><span>Subtotal</span><span>${egp(t.sub)}</span></div><div class="sum"><span>Shipping</span><span>${t.ship?egp(t.ship):"Free"}</span></div><div class="sum t"><span>Total</span><span>${egp(t.total)}</span></div>
 ${t.ship?`<p class="muted" style="margin:10px 0">Add ${egp(FREE_OVER-t.sub)} more for free shipping</p>`:""}<a class="btn" style="display:block;text-align:center;margin-top:14px" href="#/checkout">Checkout</a></div></div></div>`};

views.checkout=()=>{if(!cart.length){location.hash="#/cart";return ""}
 const t=totals();
 return `<div class="wrap"><h2>Checkout</h2><div class="two"><div class="box"><h3>Delivery details</h3><form id="co" onsubmit="return placeOrder(event)">
 <div class="grid2"><div class="f"><label>Full name</label><input name="name" required value="${esc(profile?.name||"")}"></div><div class="f"><label>Phone</label><input name="phone" required pattern="01[0-9]{9}" title="Egyptian mobile, e.g. 01012345678" inputmode="tel"></div></div>
 <div class="f"><label>Email (optional)</label><input name="email" type="email" value="${esc(user?.email||"")}"></div>
 <div class="grid2"><div class="f"><label>City</label><select name="city"><option>Cairo</option><option>Giza</option><option>Alexandria</option><option>Mansoura</option><option>Tanta</option><option>Other</option></select></div><div class="f"><label>Area</label><input name="area" required></div></div>
 <div class="f"><label>Street address</label><input name="addr" required></div><div class="f"><label>Notes (optional)</label><textarea name="notes" rows="2"></textarea></div>
 <div class="cod"><b>Payment: cash on delivery.</b> You pay in cash when your order arrives.</div><button class="btn" id="placeBtn" type="submit">Place order</button></form></div>
 <div class="box"><h3>Your order</h3>${cart.map(l=>{const p=find(l.id);return `<div class="sum"><span>${esc(p.name)} × ${l.qty}</span><span>${egp(p.price*l.qty)}</span></div>`}).join("")}
 <div class="sum"><span>Shipping</span><span>${t.ship?egp(t.ship):"Free"}</span></div><div class="sum t"><span>Total</span><span>${egp(t.total)}</span></div></div></div></div>`};
async function placeOrder(e){e.preventDefault();const f=new FormData(e.target),btn=$("#placeBtn");btn.disabled=true;btn.textContent="Placing order...";
 const customer={name:f.get("name"),phone:f.get("phone"),email:f.get("email"),city:f.get("city"),area:f.get("area"),addr:f.get("addr"),notes:f.get("notes")};
 const {data,error}=await sb.rpc("place_order",{p_customer:customer,p_items:cart.map(l=>({id:l.id,qty:l.qty}))});
 if(error){toast(error.message);btn.disabled=false;btn.textContent="Place order";await loadProducts();return false}
 sessionStorage.setItem("aur_last",JSON.stringify({no:data,name:customer.name,phone:customer.phone,total:totals().total}));
 cart=[];persistCart();await loadProducts();location.hash="#/done/"+data;return false}
views.done=id=>{const l=lget("aur_last",null)||{};const s=sessionStorage.getItem("aur_last");const o=s?JSON.parse(s):{no:id,name:"",phone:"",total:null};
 return `<div class="wrap center"><h2>Thank you${o.name?", "+esc(o.name.split(" ")[0]):""}!</h2><p style="font:15px/1.7 sans-serif">Your order <b>${esc(id)}</b> has been placed.${o.phone?` We will call you on ${esc(o.phone)} to confirm it.`:""}<br>${o.total?`Total to pay on delivery: <b>${egp(o.total)}</b>`:""}</p>
 <p class="muted" style="margin:20px 0">Save your order number to track it</p><a class="btn" href="#/track/${esc(id)}">Track my order</a> <a class="btn line" href="#/shop">Keep shopping</a></div>`};

let trackState={no:"",phone:""};
views.track=()=>{const form=`<form class="box" style="max-width:480px;margin:auto" onsubmit="return doTrack(event)"><div class="f"><label>Order number</label><input name="o" placeholder="AUR-1001" value="${esc(trackState.no)}" required></div><div class="f"><label>Phone used on the order</label><input name="p" placeholder="01012345678" value="${esc(trackState.phone)}" required></div><button class="btn" type="submit">Track</button></form>`;
 return `<div class="wrap"><h2>Track your order</h2>${form}<div id="tr"></div></div>`};
async function doTrack(e){e.preventDefault();const f=new FormData(e.target);trackState={no:f.get("o"),phone:f.get("p")};
 const {data,error}=await sb.rpc("track_order",{p_no:trackState.no,p_phone:trackState.phone});
 $("#tr").innerHTML=error||!data?`<div class="empty">No order found. Check the order number and phone.</div>`:orderBox(data);return false}
function orderBox(o){const idx=o.status=="Cancelled"?-1:STATUSES.indexOf(o.status);
 return `<div style="margin-top:30px"><h2>Order ${esc(o.order_no)}</h2><div class="center"><span class="badge ${o.status}">${o.status}</span>
 ${idx>=0?`<div class="steps">${STATUSES.map((s,i)=>`<div class="step ${i<=idx?"on":""}"><i>${i<=idx?"✓":i+1}</i>${s}</div>`).join("")}</div>`:`<p style="margin:24px 0;font:15px sans-serif">This order was cancelled.</p>`}</div>
 <div class="box" style="max-width:600px;margin:auto"><h3>Details</h3>${o.items.map(i=>`<div class="sum"><span>${esc(i.name)} × ${i.qty}</span><span>${egp(i.price*i.qty)}</span></div>`).join("")}<div class="sum"><span>Shipping</span><span>${Number(o.ship)?egp(o.ship):"Free"}</span></div><div class="sum t"><span>Total (cash on delivery)</span><span>${egp(o.total)}</span></div>
 <p class="muted" style="margin-top:14px;line-height:1.8">Deliver to: ${esc(o.name)}, ${esc(o.addr)}, ${esc(o.area)}, ${esc(o.city)}<br>Placed: ${new Date(o.created_at).toLocaleString()}</p></div></div>`}

// ---- Account ----
views.account=async(m)=>{
 if(user){const {data}=await sb.from("orders").select("*").order("created_at",{ascending:false});const mine=data||[];
  return `<div class="wrap"><h2>My account</h2><div class="two"><div class="box"><h3>My orders</h3>${mine.length?`<div class="scroll"><table><tr><th>Order</th><th>Date</th><th>Total</th><th>Status</th></tr>${mine.map(o=>`<tr><td><b>${o.order_no}</b></td><td>${new Date(o.created_at).toLocaleDateString()}</td><td>${egp(o.total)}</td><td><span class="badge ${o.status}">${o.status}</span></td></tr>`).join("")}</table></div>`:`<div class="empty">No orders yet.</div>`}</div>
  <div class="box"><h3>${esc(profile?.name||"")}</h3><p class="muted" style="margin-bottom:16px">${esc(user.email)}</p>${isAdmin()?'<p style="margin-bottom:14px"><a class="btn small" href="#/admin">Open admin</a></p>':""}<button class="btn line small" onclick="logout()">Log out</button></div></div></div>`}
 const reg=m=="register";
 return `<div class="wrap"><h2>${reg?"Create account":"Log in"}</h2><form class="box" style="max-width:400px;margin:auto" onsubmit="return ${reg?"doRegister":"doLogin"}(event)">
 ${reg?'<div class="f"><label>Full name</label><input name="name" required></div>':""}<div class="f"><label>Email</label><input name="email" type="email" required></div><div class="f"><label>Password</label><input name="p" type="password" minlength="6" required></div>
 <button class="btn" type="submit">${reg?"Create account":"Log in"}</button><p class="muted" style="margin-top:14px">${reg?'Have an account? <a href="#/account" style="text-decoration:underline">Log in</a>':'New here? <a href="#/account/register" style="text-decoration:underline">Create an account</a>'}</p></form></div>`};
async function doRegister(e){e.preventDefault();const f=new FormData(e.target);
 const {data,error}=await sb.auth.signUp({email:f.get("email"),password:f.get("p"),options:{data:{name:f.get("name")}}});
 if(error){toast(error.message);return false}
 if(!data.session){toast("Check your email to confirm your account, then log in");location.hash="#/account";return false}
 await loadAuth();toast("Welcome!");route();return false}
async function doLogin(e){e.preventDefault();const f=new FormData(e.target);
 const {error}=await sb.auth.signInWithPassword({email:f.get("email"),password:f.get("p")});
 if(error){toast(error.message);return false}
 await loadAuth();route();return false}
async function logout(){await sb.auth.signOut();await loadAuth();location.hash="#/";route()}

// ---- Admin ----
let adminTab="dash", editing=null, orderFilter="All";
views.admin=async()=>{
 if(!user)return `<div class="wrap"><h2>Admin login</h2><form class="box" style="max-width:380px;margin:auto" onsubmit="return doLogin(event)"><div class="f"><label>Email</label><input name="email" type="email" required></div><div class="f"><label>Password</label><input type="password" name="p" required></div><button class="btn" type="submit">Log in</button><p class="muted" style="margin-top:12px">Demo admin: admin@aurelia.com / admin123</p></form></div>`;
 if(!isAdmin())return `<div class="wrap"><h2>Admin</h2><div class="empty">This account is not an admin.<br><br><button class="btn line small" onclick="logout()">Log out</button></div></div>`;
 const tabs=[["dash","Dashboard"],["orders","Orders"],["products","Products"]];
 const {data:orders}=await sb.from("orders").select("*, order_items(*)").order("created_at",{ascending:false});
 window._orders=orders||[];
 const body={dash:adminDash,orders:adminOrders,products:adminProducts}[adminTab]();
 return `<div class="wrap"><div class="bar"><div class="tabs">${tabs.map(t=>`<button class="chip ${adminTab==t[0]?"on":""}" onclick="adminTab='${t[0]}';editing=null;route()">${t[1]}</button>`).join("")}</div><button class="btn line small" onclick="logout()">Log out</button></div>${body}</div>`};
function adminDash(){const orders=window._orders;const rev=orders.filter(o=>o.status!="Cancelled").reduce((a,o)=>a+Number(o.total),0);const low=products.filter(p=>p.stock<=5);
 return `<div class="stats"><div class="stat"><b>${orders.length}</b><span>Orders</span></div><div class="stat"><b>${orders.filter(o=>o.status=="Pending").length}</b><span>Pending</span></div><div class="stat"><b>${egp(rev)}</b><span>Revenue</span></div><div class="stat"><b>${products.length}</b><span>Products</span></div></div>
 <h3 style="margin-bottom:10px">Low stock (5 or less)</h3>${low.length?`<div class="scroll"><table><tr><th>Product</th><th>Stock</th></tr>${low.map(p=>`<tr><td>${esc(p.name)}</td><td>${p.stock}</td></tr>`).join("")}</table></div>`:`<div class="empty">All products are well stocked.</div>`}`}
function adminOrders(){const l=window._orders.filter(o=>orderFilter=="All"||o.status==orderFilter);
 return `<div class="chips" style="margin-bottom:16px">${["All",...STATUSES,"Cancelled"].map(s=>`<button class="chip ${orderFilter==s?"on":""}" onclick="orderFilter='${s}';route()">${s}</button>`).join("")}</div>
 ${l.length?`<div class="scroll"><table><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr>${l.map(o=>`<tr><td><b>${o.order_no}</b><br><span class="muted">${new Date(o.created_at).toLocaleDateString()}</span></td>
 <td>${esc(o.name)}<br>${esc(o.phone)}<br><span class="muted">${esc(o.area)}, ${esc(o.city)}</span></td><td>${o.order_items.map(i=>esc(i.name)+" ×"+i.qty).join("<br>")}</td><td>${egp(o.total)}</td>
 <td><select onchange="setStatus(${o.id},this.value)">${[...STATUSES,"Cancelled"].map(s=>`<option ${o.status==s?"selected":""}>${s}</option>`).join("")}</select></td></tr>`).join("")}</table></div>`:`<div class="empty">No orders yet.</div>`}`}
async function setStatus(id,s){const {error}=await sb.rpc("admin_set_status",{p_order:id,p_status:s});
 if(error){toast(error.message)}else toast("Status updated");await loadProducts();route()}
function adminProducts(){
 if(editing!==null){const p=editing==0?{id:0,name:"",cat:"Rings",price:"",stock:10,desc:"",img:"",color:"#e9d8b8",best:false}:find(editing);
 return `<form class="box" style="max-width:560px" onsubmit="return saveProduct(event,${editing})"><h3>${editing==0?"Add product":"Edit product"}</h3>
 <div class="f"><label>Name</label><input name="name" required value="${esc(p.name)}"></div>
 <div class="grid2"><div class="f"><label>Category</label><select name="cat">${CATS.map(c=>`<option ${p.cat==c?"selected":""}>${c}</option>`).join("")}</select></div><div class="f"><label>Price (EGP)</label><input name="price" type="number" min="1" required value="${p.price}"></div></div>
 <div class="grid2"><div class="f"><label>Stock</label><input name="stock" type="number" min="0" required value="${p.stock}"></div><div class="f"><label>Image URL (optional)</label><input name="img" value="${esc(p.img)}"></div></div>
 <div class="f"><label>Description</label><textarea name="desc" rows="3">${esc(p.desc)}</textarea></div>
 <div class="f"><label><input type="checkbox" name="best" style="width:auto" ${p.best?"checked":""}> Show in best sellers</label></div>
 <button class="btn" type="submit">Save</button> <button class="btn line" type="button" onclick="editing=null;route()">Cancel</button></form>`}
 return `<p style="margin-bottom:14px"><button class="btn small" onclick="editing=0;route()">+ Add product</button></p><div class="scroll"><table><tr><th></th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th></th></tr>
 ${products.map(p=>`<tr><td><span class="thumb">${art(p)}</span></td><td>${esc(p.name)}</td><td>${p.cat}</td><td>${egp(p.price)}</td><td>${p.stock}</td><td><button class="btn line small" onclick="editing=${p.id};route()">Edit</button> <button class="btn line small" onclick="delProduct(${p.id})">Delete</button></td></tr>`).join("")}</table></div>`}
async function saveProduct(e,id){e.preventDefault();const f=new FormData(e.target);
 const d={name:f.get("name"),cat:f.get("cat"),price:+f.get("price"),stock:+f.get("stock"),img:f.get("img").trim(),descr:f.get("desc"),best:f.get("best")=="on"};
 const {error}=id==0?await sb.from("products").insert(d):await sb.from("products").update(d).eq("id",id);
 if(error){toast(error.message);return false}
 editing=null;await loadProducts();toast("Product saved");route();return false}
async function delProduct(id){if(!confirm("Delete this product?"))return;const {error}=await sb.from("products").delete().eq("id",id);
 if(error){toast(error.message);return}await loadProducts();route()}

async function route(){
 const [,r="",a]=location.hash.slice(1).split("/");
 const v=views[r||"home"]||views.home;
 const html=await v(a?decodeURIComponent(a):undefined);
 $("#app").innerHTML=html;window.scrollTo(0,0);persistCart();
}
window.addEventListener("hashchange",route);
(async()=>{persistCart();await Promise.all([loadProducts(),loadAuth()]);sb.auth.onAuthStateChange(()=>{});route()})();
