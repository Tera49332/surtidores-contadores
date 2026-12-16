import { createHeader } from '../components/header.js';
import { showToast } from '../components/toast.js';
import { getLatestReading, saveReading } from '../db.js';
import { getActiveBusiness, getActiveServices, getActiveBusinessName, getCounterStyle } from '../utils/constants.js';
import { isAdmin, logout } from '../utils/session.js';
import { formatDateTime } from '../utils/date-helpers.js';

export async function renderRegisterPage() {
  const container = document.createElement('div');
  container.className = 'page-content register-page';

  const activeBusiness = getActiveBusiness();
  const usePrefix3 = activeBusiness.usePrefix3 !== false;
  const isDailyDiffGuard = ['estacion_33405', 'estacion_96544', 'estacion_34081', 'estacion_6082'].includes(activeBusiness.id);
  const MAX_POSITIVE_DIFF = 10000;
  const MAX_NEGATIVE_DIFF = -10;
  const businessName = getActiveBusinessName();
  const headerHtml = createHeader(isAdmin() ? 'Nueva Toma de Contadores' : 'Toma de Contadores', isAdmin());
  const servicesDef = getActiveServices();
  const latestReading = await getLatestReading();

  // Format current local datetime for datetime-local input
  const now = new Date();
  const localIsoDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  let formHtml = `
    <form id="registerForm" novalidate style="padding: 1rem; padding-bottom: 5rem; display: flex; flex-direction: column; gap: 1rem;">
      <!-- NAVEGACIÓN RÁPIDA / CAMBIAR DE TAREA -->
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <button type="button" onclick="window.location.hash='#menu'" 
                style="background: rgba(0, 43, 73, 0.05); border: 1px solid rgba(0, 43, 73, 0.15); border-radius: 8px; padding: 6px 12px; font-size: 0.85rem; font-weight: 700; color: #002B49; cursor: pointer; display: inline-flex; align-items: center; gap: 0.4rem;">
          <span>←</span> Menú de tareas
        </button>
        <button type="button" onclick="window.location.hash='#gas-register'"
                style="background: rgba(255, 102, 0, 0.08); border: 1px solid rgba(255, 102, 0, 0.25); border-radius: 8px; padding: 6px 12px; font-size: 0.85rem; font-weight: 700; color: #ff6600; cursor: pointer; display: inline-flex; align-items: center; gap: 0.4rem;">
          <span>🔥</span> Butano / Propano ➔
        </button>
      </div>

      <div class="card" style="padding: 1rem; background: #ffffff; border: 1px solid var(--border-color); border-radius: 12px;">
        <label style="display: block; font-size: 0.85rem; font-weight: 600; color: var(--text-muted); margin-bottom: 0.4rem;">
          📅 Fecha y Hora de la Toma
        </label>
        <input type="datetime-local" id="readingDateTime" value="${localIsoDate}" 
          style="width: 100%; padding: 0.75rem; border: 1px solid var(--border-color); border-radius: 8px; font-size: 1rem; font-weight: 600; color: var(--text-main); box-sizing: border-box;">
      </div>
  `;

  for (const service of servicesDef) {
    const badgeBg = service.color || '#005B8E';
    const calleBadgeHtml = service.product ? `
      <span style="display: inline-block; font-size: 0.75rem; font-weight: 700; color: ${service.textColor || '#ffffff'}; background: ${badgeBg}; padding: 3px 10px; border-radius: 8px; margin-top: 3px; box-shadow: 0 1px 3px rgba(0,0,0,0.15); letter-spacing: 0.3px;">
        ${service.product}
      </span>
    ` : '';

    formHtml += `
      <div class="register-section card" style="background: #ffffff; border: 1px solid var(--border-color); border-radius: 12px; overflow: hidden; box-shadow: 0 2px 6px rgba(0,0,0,0.03);">
        <div class="section-header" style="padding: 0.85rem 1rem; display: flex; justify-content: space-between; align-items: center; background: rgba(0, 43, 73, 0.03); border-bottom: 1px solid var(--border-light); cursor: pointer;">
          <div style="display: flex; align-items: center; gap: 0.6rem;">
            <span style="font-size: 1.25rem;">${service.icon || '⛽'}</span>
            <div>
              <h3 style="margin: 0; font-size: 1rem; color: #002B49; font-weight: 800;">${service.name}</h3>
              ${calleBadgeHtml}
            </div>
          </div>
          <span class="toggle-icon" style="color: var(--text-muted); font-size: 0.9rem; transition: transform 0.2s;">▼</span>
        </div>
        <div class="section-content" style="padding: 1rem; display: flex; flex-direction: column; gap: 0.85rem;">
    `;

    const serviceUsePrefix3 = service.usePrefix3 !== undefined ? service.usePrefix3 : usePrefix3;

    service.counters.forEach(counterObj => {
      const counter = counterObj.short || counterObj.name;
      const unit = counterObj.unit || 'L';
      const prevVal = latestReading?.data?.[service.name]?.[counter] ?? 0;
      const prevIntStr = prevVal > 0 ? String(Math.trunc(prevVal)) : '';
      const prefix3 = serviceUsePrefix3 ? (prevIntStr.length >= 3 ? prevIntStr.slice(0, 3) : prevIntStr) : '';
      const initialInputVal = serviceUsePrefix3 ? prefix3 : (prevVal > 0 ? prevVal : '');
      const inputPlaceholder = serviceUsePrefix3 ? (prevVal > 0 ? prevVal : '0.00') : '0';
      const cStyle = getCounterStyle(service, counterObj);
      
      const counterBadgeHtml = counterObj.product ? `
        <span style="font-size: 0.72rem; font-weight: 700; color: ${cStyle.textColor}; background: ${cStyle.color}; padding: 2px 8px; border-radius: 6px; box-shadow: 0 1px 2px rgba(0,0,0,0.15); letter-spacing: 0.3px;">
          ${counterObj.product}
        </span>
      ` : '';

      const prefixBadgeHtml = (serviceUsePrefix3 && prefix3) ? `
        <span style="font-size: 0.74rem; font-weight: 800; color: #002B49; background: #e3f2fd; border: 1px solid #90caf9; padding: 1px 6px; border-radius: 5px; letter-spacing: 0.5px;" title="Primeros 3 dígitos del contador">
          🔢 ${prefix3}…
        </span>
      ` : '';

      formHtml += `
        <div class="input-group" style="display: flex; flex-direction: column; gap: 0.35rem;">
          <label style="color: var(--text-main); font-size: 0.85rem; font-weight: 600; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.25rem;">
            <span style="display: flex; align-items: center; gap: 0.4rem;">
              ${counterBadgeHtml}
              <span>${counter} (${unit})</span>
              ${prefixBadgeHtml}
            </span>
            <span class="register-ref" data-fill="${prevVal > 0 ? prevVal : ''}" style="color: var(--text-muted); font-size: 0.8rem; font-weight: 500; cursor: pointer;" title="Pulsa para copiar la lectura anterior completa">
              Ref: <strong>${prevVal.toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${unit}</strong>
            </span>
          </label>
          <div style="position: relative; display: flex; align-items: center;">
            <input type="text" 
                   inputmode="decimal"
                   autocomplete="off"
                   class="input input-counter" 
                   data-service="${service.name}" 
                   data-counter="${counter}" 
                   data-prev="${prevVal}" 
                   data-prefix="${prefix3}"
                   data-use-prefix="${serviceUsePrefix3 ? '1' : '0'}"
                   value="${initialInputVal}" 
                   placeholder="${inputPlaceholder}" 
                   style="background: #ffffff; border: 1.5px solid #002B49; border-radius: 8px; padding: 0.8rem; padding-right: 2.5rem; color: var(--text-main); font-size: 1.1rem; font-weight: 700; width: 100%; box-sizing: border-box;">
            <span style="position: absolute; right: 0.85rem; color: var(--text-muted); font-weight: 600; font-size: 0.9rem; pointer-events: none;">${unit}</span>
          </div>
          <div class="counter-warning" style="display: none; margin-top: 0.35rem; font-size: 0.78rem; font-weight: 700; color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 0.35rem 0.55rem;"></div>
        </div>
      `;
    });

    formHtml += `</div></div>`;
  }

  formHtml += `
    <div class="register-footer" style="margin-top: 0.5rem;">
      <button type="submit" id="btnSubmitRegister" class="btn btn-primary" style="width: 100%; padding: 1rem; border-radius: 10px; font-weight: 700; font-size: 1.1rem; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 0.5rem; background: #002B49; color: #fff; border: none; box-shadow: 0 4px 12px rgba(0, 43, 73, 0.25);">
        💾 Guardar Lecturas
      </button>
    </div>
  </form>`;

  container.innerHTML = headerHtml + formHtml;

  const validateCounterInput = (input) => {
    const group = input.closest('.input-group');
    const warnEl = group ? group.querySelector('.counter-warning') : null;
    if (!latestReading) {
      input.style.borderColor = '#002B49';
      input.style.background = '#ffffff';
      if (warnEl) warnEl.style.display = 'none';
      return { v: parseFloat(String(input.value || '').replace(',', '.')) || 0, prev: 0, diff: 0, isLargeDiff: false, isSmaller: false };
    }

    const s = input.dataset.service;
    const c = input.dataset.counter;
    const prev = parseFloat(input.dataset.prev) || 0;
    const valStr = (input.value !== undefined && input.value !== null ? String(input.value) : '').trim();
    const v = valStr === '' ? prev : (parseFloat(valStr.replace(',', '.')) || 0);
    const diff = v - prev;
    const isLargeDiff = isDailyDiffGuard && (diff > MAX_POSITIVE_DIFF || diff < MAX_NEGATIVE_DIFF);
    const isSmaller = v < prev;

    if (isLargeDiff) {
      input.style.borderColor = 'var(--error)';
      input.style.background = '#fff5f5';
      if (warnEl) {
        const sign = diff >= 0 ? '+' : '';
        warnEl.textContent = `⚠️ Revisar ${c} ${s} - Error datos (${sign}${diff.toLocaleString('es-ES')} L)`;
        warnEl.style.display = 'block';
      }
    } else if (isSmaller) {
      input.style.borderColor = 'var(--error)';
      input.style.background = '#fff5f5';
      if (warnEl) {
        warnEl.textContent = `⚠️ Valor menor que la lectura anterior (${diff.toLocaleString('es-ES')} L)`;
        warnEl.style.display = 'block';
      }
    } else {
      input.style.borderColor = '#002B49';
      input.style.background = '#ffffff';
      if (warnEl) warnEl.style.display = 'none';
    }

    return { v, prev, diff, isLargeDiff, isSmaller };
  };

  // Focus and live validation behavior
  container.querySelectorAll('.input-counter').forEach(input => {
    input.addEventListener('focus', () => {
      if (input.dataset.usePrefix === '1') {
        setTimeout(() => {
          try {
            const len = input.value.length;
            input.setSelectionRange(len, len);
          } catch (e) {}
        }, 0);
      } else {
        // Estación sin prefijo de 3 dígitos (ej. 33885): al pulsar se pone a 0 (vacía con placeholder 0) para meter la nueva lectura
        if (input.value === String(input.dataset.prev)) {
          input.value = '';
        }
      }
    });
    input.addEventListener('input', () => validateCounterInput(input));
  });

  // Allow tapping "Ref: ..." to copy the full previous value if a counter didn't move
  container.querySelectorAll('.register-ref').forEach(refEl => {
    refEl.addEventListener('click', (e) => {
      e.preventDefault();
      const fillVal = refEl.dataset.fill;
      if (fillVal) {
        const group = refEl.closest('.input-group');
        const input = group ? group.querySelector('.input-counter') : null;
        if (input) {
          input.value = fillVal;
          validateCounterInput(input);
          input.focus();
        }
      }
    });
  });

  // Toggle accordion functionality
  const sections = container.querySelectorAll('.register-section');
  sections.forEach(section => {
    const header = section.querySelector('.section-header');
    const content = section.querySelector('.section-content');
    const icon = section.querySelector('.toggle-icon');
    
    header.addEventListener('click', () => {
      const isHidden = content.style.display === 'none';
      content.style.display = isHidden ? 'flex' : 'none';
      icon.style.transform = isHidden ? 'rotate(0deg)' : 'rotate(-90deg)';
    });
  });

  // Submit handling
  const form = container.querySelector('#registerForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const data = {};
    const largeDiffCounters = [];
    const smallerCounters = [];
    let firstSuspectInput = null;
    const dateInput = container.querySelector('#readingDateTime');
    const selectedDate = dateInput && dateInput.value ? new Date(dateInput.value) : new Date();

    container.querySelectorAll('.input-counter').forEach(input => {
      const s = input.dataset.service;
      const c = input.dataset.counter;
      const { v, prev, diff, isLargeDiff, isSmaller } = validateCounterInput(input);

      if (isLargeDiff) {
        const sign = diff >= 0 ? '+' : '';
        largeDiffCounters.push(`• Revisar ${c} ${s} - Error datos (${sign}${diff.toLocaleString('es-ES')} L)`);
        if (!firstSuspectInput) firstSuspectInput = input;
      } else if (isSmaller) {
        smallerCounters.push(`• ${s} (${c}): Nuevo ${v} L < Anterior ${prev} L`);
        if (!firstSuspectInput) firstSuspectInput = input;
      }

      if (!data[s]) data[s] = {};
      data[s][c] = v;
    });

    if (largeDiffCounters.length > 0) {
      if (!isAdmin()) {
        alert(
          `⛔ BLOQUEADO — ERROR EN TOMA DE DATOS:\n\n` +
          largeDiffCounters.join('\n') +
          `\n\nNo se puede guardar hasta corregir los contadores marcados.`
        );
        showToast(largeDiffCounters[0].replace('• ', ''), 'error');
        if (firstSuspectInput) {
          const secContent = firstSuspectInput.closest('.section-content');
          if (secContent) secContent.style.display = 'flex';
          firstSuspectInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
          firstSuspectInput.focus();
        }
        return;
      }

      const proceed = confirm(
        `⚠️ REVISAR TOMA DE DATOS — ERROR DATOS:\n\n` +
        largeDiffCounters.join('\n') +
        `\n\nPulsa CANCELAR para revisar y corregir los datos (o Aceptar solo si estás seguro, ej. cambio de surtidor).`
      );
      if (!proceed) {
        showToast(largeDiffCounters[0].replace('• ', ''), 'error');
        if (firstSuspectInput) {
          const secContent = firstSuspectInput.closest('.section-content');
          if (secContent) secContent.style.display = 'flex';
          firstSuspectInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
          firstSuspectInput.focus();
        }
        return;
      }
    } else if (smallerCounters.length > 0) {
      const proceed = confirm(
        `Aviso: Los siguientes totalizadores tienen un valor menor que la lectura anterior:\n\n` +
        smallerCounters.join('\n') +
        `\n\n¿Deseas guardar estos datos igualmente? (por ejemplo, por reinicio o sustitución de surtidor)`
      );
      if (!proceed) return;
    } else {
      if (!confirm('¿Confirmas guardar el registro de totalizadores?')) return;
    }

    const submitBtn = container.querySelector('#btnSubmitRegister');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Guardando lecturas...';
      submitBtn.style.opacity = '0.7';
    }

    const readingData = {
      id: (window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'rec_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)),
      date: selectedDate.toISOString(),
      data
    };

    try {
      await saveReading(readingData);
      showToast('Lecturas guardadas correctamente', 'success');

      if (isAdmin()) {
        window.location.hash = '#dashboard';
      } else {
        // Pantalla de confirmación para el Operador del punto de venta
        showOperatorConfirmation(container, businessName, selectedDate);
      }
    } catch (err) {
      console.error('Error al guardar lectura:', err);
      showToast(`Error al guardar: ${err.message || 'Error desconocido'}`, 'error');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = '💾 Guardar Lecturas';
        submitBtn.style.opacity = '1';
      }
    }
  });

  return container;
}

function showOperatorConfirmation(container, businessName, selectedDate) {
  container.innerHTML = `
    <header class="app-header" style="display: flex; justify-content: center; align-items: center; padding: 0.8rem 1rem; background: #ffffff; border-bottom: 2px solid #ff6600; box-shadow: 0 2px 8px rgba(0,0,0,0.06);">
      <div style="display: flex; align-items: center; gap: 0.6rem;">
        <img src="/repsol-logo.jpg" alt="Repsol" style="height: 40px; width: auto; object-fit: contain;">
        <span style="font-size: 1.2rem; font-weight: 900; letter-spacing: 1.5px; color: #002B49;">CONTADORES</span>
      </div>
    </header>

    <div style="padding: 2rem 1.2rem; text-align: center; max-width: 480px; margin: 1rem auto;">
      <div style="width: 80px; height: 80px; background: #e8f5e9; color: #2e7d32; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 3rem; margin: 0 auto 1.5rem; box-shadow: 0 4px 16px rgba(46, 125, 50, 0.2);">
        ✓
      </div>

      <h2 style="color: #002B49; font-size: 1.5rem; font-weight: 800; margin-bottom: 0.5rem;">
        ¡Lecturas Guardadas con Éxito!
      </h2>

      <p style="color: var(--text-muted); font-size: 0.95rem; margin-bottom: 1.5rem; line-height: 1.5;">
        Los totalizadores de <strong>${businessName}</strong> se han registrado correctamente con fecha:
        <br>
        <span style="display: inline-block; margin-top: 0.4rem; font-weight: 700; color: #002B49; background: #f0f4f8; padding: 4px 12px; border-radius: 8px;">
          📅 ${formatDateTime(selectedDate)}
        </span>
      </p>

      <div style="display: flex; flex-direction: column; gap: 0.8rem; margin-top: 2rem;">
        <button id="btnOperatorLogout" class="btn btn-primary" style="width: 100%; padding: 1rem; border-radius: 10px; font-weight: 700; font-size: 1.05rem; background: #ff6600; color: #fff; border: none; cursor: pointer; box-shadow: 0 4px 12px rgba(255, 102, 0, 0.3);">
          🚪 Finalizar y Cerrar Sesión
        </button>

        <button id="btnOperatorMenu" class="btn btn-secondary" style="width: 100%; padding: 0.8rem; border-radius: 10px; font-weight: 600; font-size: 0.95rem; background: #ffffff; border: 1px solid var(--border-color); color: var(--text-muted); cursor: pointer;">
          📋 Ir al Menú de Tareas
        </button>

        <button id="btnOperatorNewReading" class="btn btn-secondary" style="width: 100%; padding: 0.8rem; border-radius: 10px; font-weight: 600; font-size: 0.95rem; background: transparent; border: none; color: var(--text-dim); cursor: pointer;">
          📝 Modificar o registrar otra lectura
        </button>
      </div>
    </div>
  `;

  container.querySelector('#btnOperatorLogout').addEventListener('click', () => {
    logout();
    window.location.hash = '#login';
    window.location.reload();
  });

  container.querySelector('#btnOperatorMenu').addEventListener('click', () => {
    window.location.hash = '#menu';
  });

  container.querySelector('#btnOperatorNewReading').addEventListener('click', () => {
    window.location.reload();
  });
}
