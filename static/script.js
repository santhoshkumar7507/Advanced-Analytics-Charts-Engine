// --- UI Navigation Routing ---
const navButtons = document.querySelectorAll('.nav-btn');
const viewPanels = document.querySelectorAll('.view-panel');

navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        // Remove active class from all buttons and panels
        navButtons.forEach(b => b.classList.remove('active'));
        viewPanels.forEach(p => p.classList.remove('active'));
        
        // Add active class to clicked button and target panel
        btn.classList.add('active');
        const targetView = btn.getAttribute('data-view');
        document.getElementById(`view-${targetView}`).classList.add('active');

        // Optional: Re-render charts if navigating to Analytics
        if (targetView === 'analytics') {
            updateAnalyticsCharts();
        }
    });
});

// --- Toast Notifications ---
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'bx-info-circle';
    let title = 'System Notification';
    if(type === 'success') { icon = 'bx-check-circle'; title = 'Operation Successful'; }
    if(type === 'danger') { icon = 'bx-error-circle'; title = 'System Error'; }

    toast.innerHTML = `
        <div class="toast-icon"><i class='bx ${icon}'></i></div>
        <div class="toast-body">
            <h4>${title}</h4>
            <p>${message}</p>
        </div>
    `;

    container.appendChild(toast);
    
    // Animate In
    setTimeout(() => toast.classList.add('show'), 50);
    
    // Animate Out
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}

// --- Data Management Architecture ---
let globalInventory = [];
let charts = { main: null, pie: null, bar: null };

// Init function
async function initializeSystem() {
    showToast('Initializing Nexus Prime systems...', 'info');
    await fetchInventory();
    initCharts();
}

async function fetchInventory() {
    try {
        const res = await fetch('/api/inventory');
        globalInventory = await res.json();
        
        updateDashboardCards();
        renderTable(globalInventory);
        updateAnalyticsCharts();
    } catch (err) {
        showToast('Failed to sync with central mainframe.', 'danger');
        console.error(err);
    }
}

// --- Dashboard & Metrics ---
function updateDashboardCards() {
    document.getElementById('dashTotalItems').innerText = globalInventory.length;
    document.getElementById('navItemCount').innerText = globalInventory.length;
    
    const value = globalInventory.reduce((acc, item) => acc + (item.price * item.quantity), 0);
    document.getElementById('dashTotalValue').innerText = '$' + value.toLocaleString();
    
    const lowStock = globalInventory.filter(i => i.quantity < 5).length;
    document.getElementById('dashLowStock').innerText = lowStock;
}

// --- Table Rendering Engine ---
function renderTable(data) {
    const tbody = document.getElementById('inventoryBody');
    tbody.innerHTML = '';

    data.forEach((item, index) => {
        const tr = document.createElement('tr');
        
        let statusCls = 'optimal';
        let statusTxt = 'Optimal';
        if(item.quantity === 0) { statusCls = 'critical'; statusTxt = 'Depleted'; }
        else if(item.quantity < 5) { statusCls = 'warning'; statusTxt = 'Critical'; }

        tr.innerHTML = `
            <td><span class="id-hash">#${item.id}</span></td>
            <td><strong>${item.name}</strong></td>
            <td><span style="color:var(--neon-purple)">${item.category}</span></td>
            <td>${item.quantity} units</td>
            <td class="price-tag">$${item.price.toFixed(2)}</td>
            <td><span class="status-pill ${statusCls}">${statusTxt}</span></td>
            <td class="text-right">
                <div class="action-group">
                    <button class="action-btn edit" onclick="openEdit('${item.id}')" title="Modify Asset"><i class='bx bx-edit-alt'></i></button>
                    <button class="action-btn delete" onclick="deleteAsset('${item.id}')" title="Purge Asset"><i class='bx bx-trash'></i></button>
                </div>
            </td>
        `;
        
        // Staggered Entrance Animation
        tr.style.opacity = '0';
        tr.style.transform = 'translateY(15px)';
        tbody.appendChild(tr);

        setTimeout(() => {
            tr.style.opacity = '1';
            tr.style.transform = 'translateY(0)';
        }, 50 * index);
    });
}

// --- Modal Engine ---
const modal = document.getElementById('superModal');
const form = document.getElementById('superForm');

function openModal() {
    form.reset();
    document.getElementById('f_id').value = '';
    document.getElementById('modalTitleText').innerText = 'Accession Protocol (Add)';
    modal.classList.add('show');
}

function openEdit(id) {
    const item = globalInventory.find(i => i.id === id);
    if(!item) return;

    document.getElementById('f_id').value = item.id;
    document.getElementById('f_name').value = item.name;
    document.getElementById('f_cat').value = item.category;
    document.getElementById('f_qty').value = item.quantity;
    document.getElementById('f_price').value = item.price;
    
    document.getElementById('modalTitleText').innerText = 'Modification Protocol (Edit)';
    modal.classList.add('show');
}

function closeModal() {
    modal.classList.remove('show');
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('f_id').value;
    const data = {
        name: document.getElementById('f_name').value,
        category: document.getElementById('f_cat').value,
        quantity: parseInt(document.getElementById('f_qty').value),
        price: parseFloat(document.getElementById('f_price').value)
    };

    const method = id ? 'PUT' : 'POST';
    const url = id ? `/api/inventory/${id}` : '/api/inventory';

    try {
        await fetch(url, {
            method, headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(data)
        });
        showToast(id ? 'Asset modified successfully.' : 'Asset injected into matrix.', 'success');
        closeModal();
        fetchInventory();
    } catch (err) {
        showToast('Operation rejected by mainframe.', 'danger');
    }
});

async function deleteAsset(id) {
    if(!confirm("WARNING: Are you sure you want to purge this asset from the matrix?")) return;
    try {
        await fetch(`/api/inventory/${id}`, { method: 'DELETE' });
        showToast('Asset purged.', 'info');
        fetchInventory();
    } catch(err) {
        showToast('Purge failed.', 'danger');
    }
}

// --- Search & Filtering ---
document.getElementById('globalSearch').addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    const cat = document.getElementById('catFilter').value;
    filterEngine(term, cat);
});

document.getElementById('catFilter').addEventListener('change', (e) => {
    const term = document.getElementById('globalSearch').value.toLowerCase();
    const cat = e.target.value;
    filterEngine(term, cat);
});

function filterEngine(term, category) {
    const filtered = globalInventory.filter(i => {
        const matchT = i.name.toLowerCase().includes(term) || i.id.includes(term);
        const matchC = category === 'All' || i.category === category;
        return matchT && matchC;
    });
    renderTable(filtered);
}

// --- Chart Engines (Chart.js) ---
Chart.defaults.color = '#8A8D98';
Chart.defaults.font.family = "'Space Grotesk', sans-serif";

function initCharts() {
    const ctxMain = document.getElementById('mainChart').getContext('2d');
    const gradientMain = ctxMain.createLinearGradient(0, 0, 0, 400);
    gradientMain.addColorStop(0, 'rgba(0, 240, 255, 0.4)');
    gradientMain.addColorStop(1, 'rgba(0, 240, 255, 0.05)');

    charts.main = new Chart(ctxMain, {
        type: 'line',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            datasets: [{
                label: 'Global Valuation',
                data: [12000, 19000, 15000, 25000, 22000, 30000],
                borderColor: '#00F0FF',
                backgroundColor: gradientMain,
                borderWidth: 2, tension: 0.4, fill: true,
                pointBackgroundColor: '#0D1117', pointBorderColor: '#00F0FF', pointBorderWidth: 2, pointRadius: 4
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, border: { dash: [5, 5] } },
                x: { grid: { display: false } }
            }
        }
    });

    const ctxPie = document.getElementById('pieChart').getContext('2d');
    charts.pie = new Chart(ctxPie, {
        type: 'doughnut',
        data: {
            labels: ['Electronics', 'Furniture', 'Accessories', 'Other'],
            datasets: [{
                data: [0, 0, 0, 0],
                backgroundColor: ['#00F0FF', '#8B5CF6', '#EC4899', '#10B981'],
                borderWidth: 0, hoverOffset: 4
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, cutout: '75%', plugins: { legend: { position: 'bottom' } } }
    });

    const ctxBar = document.getElementById('barChart').getContext('2d');
    charts.bar = new Chart(ctxBar, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Stock Volume',
                data: [],
                backgroundColor: '#8B5CF6',
                borderRadius: 4
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { grid: { color: 'rgba(255,255,255,0.05)' } },
                x: { grid: { display: false } }
            }
        }
    });
}

function updateAnalyticsCharts() {
    if(!charts.pie || !charts.bar) return;

    const catData = { 'Electronics':0, 'Furniture':0, 'Accessories':0, 'Other':0 };
    globalInventory.forEach(item => {
        if(catData[item.category] !== undefined) catData[item.category]++;
        else catData['Other']++;
    });
    
    charts.pie.data.datasets[0].data = [catData['Electronics'], catData['Furniture'], catData['Accessories'], catData['Other']];
    charts.pie.update();

    // Top 5 items by quantity for the bar chart
    const sorted = [...globalInventory].sort((a,b) => b.quantity - a.quantity).slice(0, 5);
    charts.bar.data.labels = sorted.map(i => i.name.length > 15 ? i.name.substring(0,15)+'...' : i.name);
    charts.bar.data.datasets[0].data = sorted.map(i => i.quantity);
    charts.bar.update();
}

function loadChart() {
    showToast('Refreshing valuation algorithms...', 'info');
    setTimeout(() => {
        const newData = Array.from({length: 6}, () => Math.floor(Math.random() * 40000) + 10000);
        charts.main.data.datasets[0].data = newData;
        charts.main.update();
        showToast('Dynamics updated.', 'success');
    }, 800);
}

// Bootstrap
window.addEventListener('DOMContentLoaded', initializeSystem);
