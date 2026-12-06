const pool = require('../config/db');

const obtenerFechaHoraColombia = () => {
    const ahora = new Date();
    const fechaHoy = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Bogota',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(ahora);

    const horaActual = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'America/Bogota',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    }).format(ahora);

    return { fechaHoy, horaActual };
};

const asegurarTablaAsistencias = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS asistencias (
            id INT AUTO_INCREMENT PRIMARY KEY,
            documento VARCHAR(50) NOT NULL,
            nombre_trabajador VARCHAR(150) NOT NULL DEFAULT '',
            nombre_rol VARCHAR(100) NOT NULL DEFAULT 'Sin rol',
            fecha_registro VARCHAR(20) NOT NULL,
            hora_entrada VARCHAR(20) NULL,
            hora_salida VARCHAR(20) NULL,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    const [cols] = await pool.query('SHOW COLUMNS FROM asistencias');
    const nombresCols = cols.map(c => c.Field);

    if (nombresCols.includes('tipo_registro')) {
        await pool.query(`ALTER TABLE asistencias MODIFY COLUMN tipo_registro VARCHAR(20) NULL DEFAULT 'Entrada'`);
    }
    if (!nombresCols.includes('nombre_trabajador')) {
        await pool.query(`ALTER TABLE asistencias ADD COLUMN nombre_trabajador VARCHAR(150) NOT NULL DEFAULT ''`);
    }
    if (!nombresCols.includes('nombre_rol')) {
        await pool.query(`ALTER TABLE asistencias ADD COLUMN nombre_rol VARCHAR(100) NOT NULL DEFAULT 'Sin rol'`);
    }
    if (!nombresCols.includes('fecha_registro')) {
        await pool.query(`ALTER TABLE asistencias ADD COLUMN fecha_registro VARCHAR(20) NULL`);
    }
    if (!nombresCols.includes('hora_entrada')) {
        await pool.query(`ALTER TABLE asistencias ADD COLUMN hora_entrada VARCHAR(20) NULL`);
    }
    if (!nombresCols.includes('hora_salida')) {
        await pool.query(`ALTER TABLE asistencias ADD COLUMN hora_salida VARCHAR(20) NULL`);
    }
};

const registrarTrabajador = async (req, res) => {
    try {
        const documento = String(req.body.documento || '').trim();
        const nombres = String(req.body.nombre || req.body.nombres || '').trim();
        const apellidos = String(req.body.apellido || req.body.apellidos || '').trim();
        const telefono = String(req.body.telefono || '').trim();
        const fecha = req.body.fecha;
        const fk_rol = req.body.fk_rol || req.body.id_rol;

        if (!documento || !nombres || !apellidos || !telefono || !fecha || !fk_rol) {
            return res.status(400).json({
                success: false,
                message: 'Todos los campos son obligatorios, incluido el rol'
            });
        }

        await pool.query(
            'INSERT INTO trabajadores (documento, nombres, apellidos, telefono, fecha, fk_rol) VALUES (?, ?, ?, ?, ?, ?)',
            [documento, nombres, apellidos, telefono, fecha, fk_rol]
        );

        res.status(201).json({ success: true, message: 'Trabajador registrado con éxito' });
    } catch (error) {
        console.error('ERROR REGISTRAR:', error);
        res.status(500).json({
            success: false,
            message: error.sqlMessage || error.message || 'Error al registrar'
        });
    }
};

const loginTrabajador = async (req, res) => {
    try {
        const documento = String(req.body.documento || '').trim();
        if (!documento) {
            return res.status(400).json({ success: false, message: 'Ingresa un número de documento' });
        }

        const [rows] = await pool.query(
            `SELECT t.id_trabajador, t.documento, t.nombres, t.apellidos, t.telefono, t.fecha, t.fk_rol, r.nombre_rol
             FROM trabajadores t
             LEFT JOIN roles r ON t.fk_rol = r.id_rol
             WHERE t.documento = ?`,
            [documento]
        );

        if (rows.length > 0) {
            const nombreCompleto = `${rows[0].nombres} ${rows[0].apellidos}`.trim();
            res.json({
                success: true,
                nombre: nombreCompleto,
                rol: rows[0].nombre_rol || 'Sin rol',
                lote: 'General',
                estado: 'Activo',
                trabajador: rows[0]
            });
        } else {
            res.status(404).json({ success: false, message: 'Documento no encontrado' });
        }
    } catch (error) {
        console.error('ERROR LOGIN:', error);
        res.status(500).json({ success: false, message: error.sqlMessage || 'Error en el servidor' });
    }
};

const obtenerTrabajadores = async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT t.id_trabajador,
                    t.documento,
                    t.nombres,
                    t.apellidos,
                    CONCAT(t.documento, ' - ', t.nombres, ' ', t.apellidos) AS nombre,
                    t.telefono,
                    t.fecha,
                    t.fk_rol,
                    t.fk_rol AS id_rol,
                    r.nombre_rol,
                    'General' AS lote,
                    'Activo' AS estado
             FROM trabajadores t
             LEFT JOIN roles r ON t.fk_rol = r.id_rol
             ORDER BY t.id_trabajador DESC`
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        console.error('ERROR OBTENER TRABAJADORES:', error);
        res.status(500).json({ success: false, message: error.sqlMessage || 'Error al consultar trabajadores' });
    }
};

const actualizarTrabajador = async (req, res) => {
    try {
        const { id } = req.params;
        const documento = String(req.body.documento || '').trim();
        const nombres = String(req.body.nombres || req.body.nombre || '').trim();
        const apellidos = String(req.body.apellidos || req.body.apellido || '').trim();
        const telefono = String(req.body.telefono || '').trim();
        const fecha = req.body.fecha;
        const fk_rol = req.body.fk_rol || req.body.id_rol;

        if (!nombres || !fk_rol) {
            return res.status(400).json({ success: false, message: 'Nombre y rol son obligatorios' });
        }

        const [actuales] = await pool.query(
            'SELECT documento, nombres, apellidos, telefono, fecha, fk_rol FROM trabajadores WHERE id_trabajador = ?',
            [id]
        );

        if (actuales.length === 0) {
            return res.status(404).json({ success: false, message: 'Trabajador no encontrado' });
        }

        const actual = actuales[0];
        const partesNombre = nombres.split(' ');
        const apellidosFinales = apellidos || actual.apellidos || partesNombre.slice(1).join(' ') || '';
        const nombresFinales = apellidos ? nombres : (partesNombre[0] || nombres);

        await pool.query(
            `UPDATE trabajadores
             SET documento = ?, nombres = ?, apellidos = ?, telefono = ?, fecha = ?, fk_rol = ?
             WHERE id_trabajador = ?`,
            [
                documento || actual.documento,
                nombresFinales,
                apellidosFinales,
                telefono || actual.telefono,
                fecha || actual.fecha,
                fk_rol || actual.fk_rol,
                id
            ]
        );

        res.json({ success: true, message: 'Trabajador actualizado' });
    } catch (error) {
        console.error('ERROR ACTUALIZAR:', error);
        res.status(500).json({ success: false, message: error.sqlMessage || 'Error al actualizar trabajador' });
    }
};

const registrarTurno = async (req, res) => {
    try {
        const documento = String(req.body.documento || '').trim();
        const tipo_registro = req.body.tipo_registro === 'Salida' ? 'Salida' : 'Entrada';

        if (!documento) {
            return res.status(400).json({ success: false, message: 'Ingresa un documento' });
        }

        const [rows] = await pool.query(
            `SELECT t.id_trabajador, t.documento, t.nombres, t.apellidos, r.nombre_rol
             FROM trabajadores t
             LEFT JOIN roles r ON t.fk_rol = r.id_rol
             WHERE t.documento = ?`,
            [documento]
        );

        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Trabajador no encontrado' });
        }

        await asegurarTablaAsistencias();

        const nombreCompleto = `${rows[0].nombres} ${rows[0].apellidos}`.trim();
        const nombreRol = rows[0].nombre_rol || 'Sin rol';
        const { fechaHoy, horaActual } = obtenerFechaHoraColombia();

        const [registrosHoy] = await pool.query(
            `SELECT id, hora_entrada, hora_salida
             FROM asistencias
             WHERE documento = ? AND fecha_registro = ?
             ORDER BY id DESC
             LIMIT 1`,
            [documento, fechaHoy]
        );

        if (tipo_registro === 'Entrada') {
            if (registrosHoy.length > 0 && registrosHoy[0].hora_entrada && !registrosHoy[0].hora_salida) {
                return res.json({
                    success: true,
                    message: `Ya tiene entrada registrada hoy (${registrosHoy[0].hora_entrada}) para ${nombreCompleto}`,
                    hora: registrosHoy[0].hora_entrada,
                    trabajador: { ...rows[0], nombre: nombreCompleto }
                });
            }

            await pool.query(
                `INSERT INTO asistencias (documento, nombre_trabajador, nombre_rol, fecha_registro, hora_entrada, hora_salida)
                 VALUES (?, ?, ?, ?, ?, NULL)`,
                [documento, nombreCompleto, nombreRol, fechaHoy, horaActual]
            );
        } else {
            if (registrosHoy.length > 0 && !registrosHoy[0].hora_salida) {
                await pool.query(
                    `UPDATE asistencias
                     SET hora_salida = ?, nombre_trabajador = ?, nombre_rol = ?
                     WHERE id = ?`,
                    [horaActual, nombreCompleto, nombreRol, registrosHoy[0].id]
                );
            } else {
                await pool.query(
                    `INSERT INTO asistencias (documento, nombre_trabajador, nombre_rol, fecha_registro, hora_entrada, hora_salida)
                     VALUES (?, ?, ?, ?, NULL, ?)`,
                    [documento, nombreCompleto, nombreRol, fechaHoy, horaActual]
                );
            }
        }

        res.status(201).json({
            success: true,
            message: `${tipo_registro} registrada (${horaActual}) para ${nombreCompleto}`,
            hora: horaActual,
            trabajador: { ...rows[0], nombre: nombreCompleto }
        });
    } catch (error) {
        console.error('ERROR TURNO:', error);
        res.status(500).json({ success: false, message: error.sqlMessage || 'Error al registrar turno' });
    }
};

const obtenerAsistencias = async (req, res) => {
    try {
        await asegurarTablaAsistencias();
        const [rows] = await pool.query(
            `SELECT id, documento, nombre_trabajador, nombre_rol, fecha_registro, hora_entrada, hora_salida
             FROM asistencias
             ORDER BY id DESC
             LIMIT 100`
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        console.error('ERROR ASISTENCIAS:', error);
        res.status(500).json({ success: false, message: error.sqlMessage || 'Error al obtener asistencias' });
    }
};

module.exports = {
    registrarTrabajador,
    loginTrabajador,
    obtenerTrabajadores,
    actualizarTrabajador,
    registrarTurno,
    obtenerAsistencias
};