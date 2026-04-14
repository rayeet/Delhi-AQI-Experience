let serialPort = null;
let currentScreen = 1;

// Collect user data
const data = {
  years: 0,
  commutePM: 0,
  daySplit: '',
  homePM: 0,
  workPM: 0,
  workerType: ''
};

const workerProfiles = {
  "delivery": { name: "DELIVERY RIDER", commute_pm: 200, commute_hours: 2, out_pm: 240, out_hours: 11, indoor_pm: 103, indoor_hours: 11, income: "Rs.18,000/month" },
  "domestic": { name: "DOMESTIC WORKER", commute_pm: 200, commute_hours: 2, out_pm: 185, out_hours: 3, indoor_pm: 103, indoor_hours: 19, income: "Rs.12,000/month" },
  "security": { name: "SECURITY GUARD", commute_pm: 200, commute_hours: 2, out_pm: 280, out_hours: 12, indoor_pm: 103, indoor_hours: 10, income: "Rs.14,000/month" },
  "vendor": { name: "STREET VENDOR", commute_pm: 220, commute_hours: 2, out_pm: 240, out_hours: 12, indoor_pm: 103, indoor_hours: 10, income: "Rs.9,000/month" },
  "construction":{ name: "CONSTRUCTION WORK", commute_pm: 200, commute_hours: 2, out_pm: 350, out_hours: 10, indoor_pm: 103, indoor_hours: 12, income: "Rs.11,000/month" }
};

// Admin port config
document.getElementById('printer-config').addEventListener('dblclick', async () => {
  try {
    serialPort = await navigator.serial.requestPort();
    await serialPort.open({ baudRate: 9600 });
    alert("Printer connected successfully! Ready to print silently.");
  } catch(e) {
    console.error("Printer connection failed", e);
  }
});

// Q1 Input Handler
const q1Input = document.getElementById('q1-input');
q1Input.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    const val = parseInt(q1Input.value);
    if(val > 0) {
      data.years = val;
      nextScreen();
    }
  }
});

// Generic Button Handlers
document.querySelectorAll('.option-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    const val = e.target.getAttribute('data-v');
    
    switch(currentScreen) {
      case 2: data.commutePM = parseInt(val); break;
      case 3: 
        data.daySplit = val; 
        if(val === 'home' || val === 'out') {
          // Skip Q5 (Workspace filtration) if they don't go to an office
          data.workPM = 103; // default
        }
        break;
      case 4: data.homePM = parseInt(val); break;
      case 5: data.workPM = parseInt(val); break;
      case 6: data.workerType = val; break;
    }

    if (currentScreen === 4 && (data.daySplit === 'home' || data.daySplit === 'out')) {
      // Skip screen 5
      document.getElementById(`screen-${currentScreen}`).classList.remove('active');
      currentScreen += 2;
      document.getElementById(`screen-${currentScreen}`).classList.add('active');
    } else if (currentScreen === 6) {
      finishAndCalculate();
    } else {
      nextScreen();
    }
  });
});

function nextScreen() {
  document.getElementById(`screen-${currentScreen}`).classList.remove('active');
  currentScreen++;
  const nextEl = document.getElementById(`screen-${currentScreen}`);
  if(nextEl) nextEl.classList.add('active');
}

function finishAndCalculate() {
  document.getElementById(`screen-${currentScreen}`).classList.remove('active');
  document.getElementById('receipt-screen').classList.add('active');

  // Hour logic based on constraints
  let homeHours = 0, workHours = 0, outHours = 0, commuteHours = 2;
  if(data.daySplit === 'home') { homeHours = 22; }
  else if (data.daySplit === 'office') { homeHours = 13; workHours = 9; }
  else if (data.daySplit === 'mix') { homeHours = 12; workHours = 5; outHours = 5; }
  else if (data.daySplit === 'out') { homeHours = 10; outHours = 12; }

  // PM2.5 calculation
  const outdoorPM = 120;
  const totalPM = (data.homePM * homeHours) + (data.workPM * workHours) + (outdoorPM * outHours) + (data.commutePM * commuteHours);
  const avgPM = totalPM / 24;
  
  // Calculate specific metrics
  const cigs = (avgPM / 22).toFixed(1);
  const lifeLoss = (((avgPM - 5) * 0.098 / 10) * data.years).toFixed(1);
  const riskMult = (avgPM - 5) / 10;
  
  // Update UI Screen Receipt
  document.getElementById('r-home').innerText = `${data.homePM} µg/m³`;
  document.getElementById('r-work').innerText = workHours > 0 ? `${data.workPM} µg/m³` : `N/A`;
  document.getElementById('r-avg').innerText = `${Math.round(avgPM)} µg/m³`;
  
  document.getElementById('r-cig').innerText = cigs;
  document.getElementById('r-life').innerText = `${lifeLoss} yrs`;
  
  document.getElementById('r-dh').innerText = `+${Math.round(riskMult * 23)}%`;
  document.getElementById('r-ds').innerText = `+${Math.round(riskMult * 24)}%`;
  document.getElementById('r-dc').innerText = `+${Math.round(riskMult * 33)}%`;
  document.getElementById('r-dl').innerText = `+${Math.round(riskMult * 12)}%`;

  // Privilege rank bracket
  let rank = 1;
  if(avgPM > 100) rank = 20;
  else if(avgPM > 80) rank = 10;
  else if(avgPM > 50) rank = 5;
  document.getElementById('r-rank').innerText = rank;

  // Print worker receipt and show message
  printWorkerReceipt(data.workerType);
  
  setTimeout(() => {
    document.getElementById('worker-message').classList.add('show');
  }, 3000); // Shows shortly after "printing" starts
}

async function printWorkerReceipt(workerKey) {
  if (!serialPort) return; // Ignore if not connected
  
  const worker = workerProfiles[workerKey];
  const tPM = (worker.commute_pm * worker.commute_hours) + (worker.out_pm * worker.out_hours) + (worker.indoor_pm * worker.indoor_hours);
  const wAvg = tPM / 24;
  const wCigs = (wAvg / 22).toFixed(1);
  const wLife = (((wAvg - 5) * 0.098 / 10) * data.years).toFixed(1);
  const wRiskMult = (wAvg - 5) / 10;

  const text = `
EXPOSURE BILL - UNPAID
--------------------------------
OCCUPATION: ${worker.name}

DAILY EXPOSURE
--------------------------------
Commute PM2.5:     ${worker.commute_pm} ug/m3
Indoor PM2.5:      ${worker.indoor_pm} ug/m3
Outdoor PM2.5:     ${worker.out_pm} ug/m3
--------------------------------
WEIGHTED AVG:      ${Math.round(wAvg)} ug/m3

CUMULATIVE TOLL
--------------------------------
Cigarettes/day:    ${wCigs}
Life Expect. Loss: ${wLife} years
Income:            ${worker.income}
Health Insurance:  None

DISEASE RISK INCREASE
--------------------------------
Heart Disease:     +${Math.round(wRiskMult * 23)}%
Stroke:            +${Math.round(wRiskMult * 24)}%
COPD:              +${Math.round(wRiskMult * 33)}%
Lung Cancer:       +${Math.round(wRiskMult * 12)}%
  
Because they cannot afford to 
filter their air, ${worker.name}
absorb the full toxicity of the
city. Clean air is a luxury good.

\n\n\n\n\n`;

  try {
    const encoder = new TextEncoder();
    const writer = serialPort.writable.getWriter();
    // ESC @ (Initialize)
    await writer.write(new Uint8Array([0x1B, 0x40]));
    
    // Normal size text
    await writer.write(encoder.encode(text));
    
    // GS V 1 (Cut paper)
    await writer.write(new Uint8Array([0x1D, 0x56, 0x41, 0x00])); 
    
    writer.releaseLock();
  } catch (err) {
    console.error("Print failed", err);
  }
}
