const API_URL = window.location.origin;

let cacheRoles = [];
let cacheTrabajadores = [];
let cacheAsistencias = [];

function extraerDocumento(nombreCompleto = '') {
    const parte = String(nombreCompleto).split('-')[0] || '';
    return parte.trim();
}

function escaparCSV(valor) {
    const texto = String(valor ?? '').replace(/"/g, '""');
    return `"${texto}"`;
}

function mostrarAviso(elemento, texto, esError = false) {
    if (!elemento) return;
    elemento.textContent = texto;
    elemento.style.color = esError ? '#dc2626' : '#15803d';
}

async function cargarRoles() {
    const selectRol = document.getElementById('rolSelect');
    const filtroRol = document.getElementById('filtroRol');
    const statRoles = document.getElementById('statRoles');

    try {
        const respuesta = await fetch(`${API_URL}/roles`);
        const roles = await respuesta.json();

        if (!Array.isArray(roles)) {
            throw new Error('La respuesta de /roles no es una lista');
        }

        cacheRoles = roles;

        if (statRoles) {
            statRoles.textContent = roles.length;
        }

        if (selectRol) {
            selectRol.innerHTML = '<option value="">Selecciona el Rol...</option>';
            roles.forEach((rol) => {
                const opcion = document.createElement('option');
                opcion.value = rol.id_rol;
                opcion.textContent = rol.nombre_rol;
                selectRol.appendChild(opcion);
            });
        }

        if (filtroRol) {
            const valorActual = filtroRol.value;
            filtroRol.innerHTML = '<option value="">Todos los cargos</option>';
            roles.forEach((rol) => {
                const opcion = document.createElement('option');
                opcion.value = rol.nombre_rol;
                opcion.textContent = rol.nombre_rol;
                filtroRol.appendChild(opcion);
            });
            filtroRol.value = valorActual;
        }
    } catch (error) {
        console.error('Error al cargar roles:', error);
        if (statRoles) {
            statRoles.textContent = '0';
        }
    }
}

function actualizarKPIs(trabajadores) {
    const totalEl = document.getElementById('statTotalTrabajadores');
    const activosEl = document.getElementById('statActivos');
    const inactivosEl = document.getElementById('statInactivos');
    const turnosEl = document.getElementById('statAsistencias');

    const total = trabajadores.length;
    const activos = trabajadores.filter((t) => (t.estado || 'Activo') === 'Activo').length;
    const inactivos = trabajadores.filter((t) => t.estado === 'Inactivo').length;

    if (totalEl) totalEl.textContent = total;
    if (activosEl) activosEl.textContent = activos;
    if (inactivosEl) inactivosEl.textContent = inactivos;
    if (turnosEl) turnosEl.textContent = cacheAsistencias.length;
}

function renderizarTrabajadores() {
    const tbody = document.getElementById('tablaTrabajadoresBody');
    if (!tbody) return;

    const textoBuscar = (document.getElementById('buscarTrabajador')?.value || '').trim().toLowerCase();
    const filtroEstado = document.getElementById('filtroEstado')?.value || '';
    const filtroRol = document.getElementById('filtroRol')?.value || '';
    const filtroLote = (document.getElementById('filtroLote')?.value || '').trim().toLowerCase();

    const filtrados = cacheTrabajadores.filter((t) => {
        const nombre = (t.nombre || '').toLowerCase();
        const rol = (t.nombre_rol || '').toLowerCase();
        const lote = (t.lote || 'General').toLowerCase();
        const estado = t.estado || 'Activo';

        const coincideTexto = !textoBuscar || nombre.includes(textoBuscar) || rol.includes(textoBuscar) || lote.includes(textoBuscar);
        const coincideEstado = !filtroEstado || estado === filtroEstado;
        const coincideRol = !filtroRol || (t.nombre_rol || '') === filtroRol;
        const coincideLote = !filtroLote || lote.includes(filtroLote);

        return coincideTexto && coincideEstado && coincideRol && coincideLote;
    });

    if (filtrados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No hay trabajadores que coincidan con el filtro.</td></tr>';
        return;
    }

    tbody.innerHTML = '';
    filtrados.forEach((t) => {
        const estadoActual = t.estado || 'Activo';
        const siguienteEstado = estadoActual === 'Activo' ? 'Inactivo' : 'Activo';
        const loteActual = t.lote || 'General';
        const doc = extraerDocumento(t.nombre);

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${t.nombre}</td>
            <td>${t.nombre_rol || 'Sin rol'}</td>
            <td>${loteActual}</td>
            <td><strong>${estadoActual}</strong></td>
            <td>
                <button type="button" data-accion="estado" data-id="${t.id}" data-estado="${siguienteEstado}">
                    Marcar ${siguienteEstado}
                </button>
                <button type="button" data-accion="lote" data-id="${t.id}" data-nombre="${t.nombre}" data-rol="${t.id_rol || ''}" data-lote="${loteActual}" data-estado="${estadoActual}">
                    Cambiar Lote
                </button>
                <button type="button" data-accion="entrada" data-doc="${doc}">
                    Entrada
                </button>
                <button type="button" data-accion="salida" data-doc="${doc}">
                    Salida
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function cargarTrabajadores() {
    try {
        const respuesta = await fetch(`${API_URL}/trabajadores`);
        const data = await respuesta.json();
        const lista = Array.isArray(data) ? data : (data.data || []);

        cacheTrabajadores = lista;
        actualizarKPIs(cacheTrabajadores);
        renderizarTrabajadores();
    } catch (error) {
        console.error('Error al cargar trabajadores:', error);
    }
}

function renderizarAsistencias() {
    const tbody = document.getElementById('tablaAsistenciasBody');
    if (!tbody) return;

    if (cacheAsistencias.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3">Sin registros de turno todavía.</td></tr>';
        return;
    }

    tbody.innerHTML = '';
    cacheAsistencias.forEach((item) => {
        const tr = document.createElement('tr');
        const fechaFormateada = item.fecha_hora ? new Date(item.fecha_hora).toLocaleString() : '-';
        tr.innerHTML = `
            <td>${item.documento}</td>
            <td><strong>${item.tipo_registro}</strong></td>
            <td>${fechaFormateada}</td>
        `;
        tbody.appendChild(tr);
    });
}

async function cargarAsistencias() {
    try {
        const respuesta = await fetch(`${API_URL}/asistencias`);
        const data = await respuesta.json();
        cacheAsistencias = Array.isArray(data) ? data : (data.data || []);

        actualizarKPIs(cacheTrabajadores);
        renderizarAsistencias();
    } catch (error) {
        console.error('Error al cargar asistencias:', error);
    }
}

async function cambiarEstadoTrabajador(id, nuevoEstado) {
    const trabajador = cacheTrabajadores.find((t) => String(t.id) === String(id));
    if (!trabajador) return;

    try {
        const respuesta = await fetch(`${API_URL}/trabajadores/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nombre: trabajador.nombre,
                id_rol: trabajador.id_rol,
                lote: trabajador.lote || 'General',
                estado: nuevoEstado
            })
        });
        const res = await respuesta.json();
        if (res.success) {
            await cargarTrabajadores();
        }
    } catch (error) {
        console.error('Error al cambiar estado:', error);
    }
}

async function cambiarLoteTrabajador(trabajadorData) {
    const nuevoLote = window.prompt('Ingresa el nuevo lote o sector de la finca:', trabajadorData.lote || 'General');
    if (nuevoLote === null) return;

    const loteLimpio = nuevoLote.trim() || 'General';

    try {
        const respuesta = await fetch(`${API_URL}/trabajadores/${trabajadorData.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                nombre: trabajadorData.nombre,
                id_rol: trabajadorData.rol,
                lote: loteLimpio,
                estado: trabajadorData.estado || 'Activo'
            })
        });
        const res = await respuesta.json();
        if (res.success) {
            await cargarTrabajadores();
        }
    } catch (error) {
        console.error('Error al cambiar lote:', error);
    }
}

async function registrarTurno(documento, tipo_registro) {
    const resultadoTurno = document.getElementById('resultadoTurno') || document.getElementById('resultadoLogin');
    const docLimpio = String(documento || '').trim();

    if (!docLimpio) {
        mostrarAviso(resultadoTurno, 'Ingresa el número de documento para registrar el turno.', true);
        return;
    }

    try {
        const respuesta = await fetch(`${API_URL}/turno`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ documento: docLimpio, tipo_registro })
        });
        const res = await respuesta.json();

        mostrarAviso(
            resultadoTurno,
            res.message || (res.success ? `${tipo_registro} registrada.` : 'No se pudo registrar el turno.'),
            !res.success
        );

        if (res.success) {
            const inputTurno = document.getElementById('docTurno');
            if (inputTurno) inputTurno.value = '';
            await cargarAsistencias();
        }
    } catch (error) {
        console.error('Error al registrar turno:', error);
        mostrarAviso(resultadoTurno, 'Error al conectar con el servidor para registrar el turno.', true);
    }
}

function exportarReporteCSV() {
    const filas = [
        ['Tipo de Reporte', 'Trabajador / Documento', 'Cargo / Tipo', 'Lote', 'Estado / Fecha']
    ];

    cacheTrabajadores.forEach((t) => {
        filas.push([
            'Personal',
            t.nombre || '',
            t.nombre_rol || 'Sin rol',
            t.lote || 'General',
            t.estado || 'Activo'
        ]);
    });

    cacheAsistencias.forEach((a) => {
        filas.push([
            'Asistencia',
            a.documento || '',
            a.tipo_registro || '',
            '-',
            a.fecha_hora || ''
        ]);
    });

    const csvContenido = filas.map((fila) => fila.map(escaparCSV).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csvContenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `agrocontrol_reporte_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
}

async function manejarLogin(event) {
    event.preventDefault();

    const docInput = document.getElementById('docLogin');
    const resultadoDiv = document.getElementById('resultadoLogin');
    const documento = docInput ? docInput.value.trim() : '';

    if (!documento) {
        if (resultadoDiv) resultadoDiv.textContent = 'Escribe el número de documento a consultar.';
        return;
    }

    try {
        const respuesta = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ documento })
        });

        const resultado = await respuesta.json();

        if (resultado.success) {
            if (resultadoDiv) {
                const infoExtra = `${resultado.lote ? ` — Lote: <strong>${resultado.lote}</strong>` : ''}${resultado.estado ? ` — Estado: <strong>${resultado.estado}</strong>` : ''}`;
                resultadoDiv.innerHTML = `Trabajador registrado: <strong>${resultado.nombre}</strong> — Rol/Cargo: <strong>${resultado.rol}</strong>${infoExtra}`;
            }
        } else if (resultadoDiv) {
            resultadoDiv.textContent = resultado.message || 'El documento no se encuentra registrado.';
        }
    } catch (error) {
        console.error('Error en consulta:', error);
        if (resultadoDiv) {
            resultadoDiv.textContent = 'Error: El servidor no responde.';
        }
    }
}

async function manejarCrearRol(event) {
    event.preventDefault();

    const rolInput = document.getElementById('nombreRol');
    const resultadoRol = document.getElementById('resultadoRol');
    const nombre_rol = rolInput ? rolInput.value.trim() : '';

    if (!nombre_rol) {
        if (resultadoRol) resultadoRol.textContent = 'Escribe el nombre del rol.';
        return;
    }

    try {
        const respuesta = await fetch(`${API_URL}/nuevo-rol`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nombre_rol })
        });

        const res = await respuesta.json();

        if (resultadoRol) {
            resultadoRol.textContent = res.message || (res.success ? 'Rol creado.' : 'No se pudo crear el rol.');
        }

        if (res.success) {
            rolInput.value = '';
            await cargarRoles();
        }
    } catch (error) {
        console.error('Error al crear rol:', error);
        if (resultadoRol) {
            resultadoRol.textContent = 'Error al conectar con el servidor.';
        }
    }
}

async function manejarRegistroTrabajador(event) {
    event.preventDefault();

    const mensajeP = document.getElementById('mensaje');
    const datos = {
        documento: document.getElementById('documento')?.value.trim() || '',
        telefono: document.getElementById('telefono')?.value.trim() || '',
        nombre: document.getElementById('nombres')?.value.trim() || '',
        apellido: document.getElementById('apellidos')?.value.trim() || '',
        fk_rol: document.getElementById('rolSelect')?.value || '',
        fecha: document.getElementById('fecha')?.value || '',
        lote: document.getElementById('lote')?.value.trim() || 'General',
        estado: document.getElementById('estado')?.value || 'Activo'
    };

    if (!datos.fk_rol) {
        if (mensajeP) mensajeP.textContent = 'Debes seleccionar un rol de la lista.';
        return;
    }

    try {
        const respuesta = await fetch(`${API_URL}/nuevo-trabajador`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datos)
        });

        const res = await respuesta.json();

        if (mensajeP) {
            mensajeP.textContent = res.message || (res.success ? 'Trabajador registrado.' : 'Error al registrar.');
        }

        if (res.success) {
            document.getElementById('trabajadorForm')?.reset();
            await cargarTrabajadores();
        }
    } catch (error) {
        console.error('Error al registrar trabajador:', error);
        if (mensajeP) {
            mensajeP.textContent = 'Error al registrar trabajador.';
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    cargarRoles();
    cargarTrabajadores();
    cargarAsistencias();

    document.getElementById('loginForm')?.addEventListener('submit', manejarLogin);
    document.getElementById('rolForm')?.addEventListener('submit', manejarCrearRol);
    document.getElementById('trabajadorForm')?.addEventListener('submit', manejarRegistroTrabajador);

    document.getElementById('btnEntrada')?.addEventListener('click', () => {
        const doc = document.getElementById('docTurno')?.value || document.getElementById('docLogin')?.value || '';
        registrarTurno(doc, 'Entrada');
    });

    document.getElementById('btnSalida')?.addEventListener('click', () => {
        const doc = document.getElementById('docTurno')?.value || document.getElementById('docLogin')?.value || '';
        registrarTurno(doc, 'Salida');
    });

    document.getElementById('btnExportarCSV')?.addEventListener('click', exportarReporteCSV);

    ['buscarTrabajador', 'filtroEstado', 'filtroRol', 'filtroLote'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', renderizarTrabajadores);
        document.getElementById(id)?.addEventListener('change', renderizarTrabajadores);
    });

    document.getElementById('tablaTrabajadoresBody')?.addEventListener('click', (e) => {
        const boton = e.target.closest('button[data-accion]');
        if (!boton) return;

        const accion = boton.dataset.accion;
        if (accion === 'estado') {
            cambiarEstadoTrabajador(boton.dataset.id, boton.dataset.estado);
        } else if (accion === 'lote') {
            cambiarLoteTrabajador({
                id: boton.dataset.id,
                nombre: boton.dataset.nombre,
                rol: boton.dataset.rol,
                lote: boton.dataset.lote,
                estado: boton.dataset.estado
            });
        } else if (accion === 'entrada') {
            registrarTurno(boton.dataset.doc, 'Entrada');
        } else if (accion === 'salida') {
            registrarTurno(boton.dataset.doc, 'Salida');
        }
    });
});