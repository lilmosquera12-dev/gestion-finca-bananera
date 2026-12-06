require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const pool = require('./config/db');

const app = express();

app.use(cors());
app.use(express.json());

const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));

const rolController = require('./controllers/rolController');
const {
    registrarTrabajador,
    loginTrabajador,
    obtenerTrabajadores,
    actualizarTrabajador,
    registrarTurno,
    obtenerAsistencias
} = require('./controllers/trabajadorController');

app.get('/', (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
});

app.get('/roles', rolController.obtenerRoles);
app.post('/nuevo-rol', rolController.crearRol);

app.delete('/roles/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!id) {
            return res.status(400).json({ success: false, message: 'ID de rol inválido' });
        }

        const [cols] = await pool.query('SHOW COLUMNS FROM roles');
        const pkCol = cols[0]?.Field || 'id_rol';

        const [enUso] = await pool.query(
            'SELECT COUNT(*) AS total FROM trabajadores WHERE fk_rol = ?',
            [id]
        );
        if (enUso[0].total > 0) {
            return res.status(400).json({
                success: false,
                message: 'No se puede eliminar: hay trabajadores usando este rol'
            });
        }

        const [result] = await pool.query(`DELETE FROM roles WHERE \`${pkCol}\` = ?`, [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Rol no encontrado' });
        }

        res.json({ success: true, message: 'Rol eliminado correctamente' });
    } catch (error) {
        console.error('ERROR ELIMINAR ROL:', error);
        res.status(500).json({ success: false, message: error.sqlMessage || 'Error al eliminar rol' });
    }
});

app.post('/nuevo-trabajador', registrarTrabajador);
app.post('/login', loginTrabajador);
app.get('/trabajadores', obtenerTrabajadores);
app.put('/trabajadores/:id', actualizarTrabajador);
app.post('/turno', registrarTurno);
app.get('/asistencias', obtenerAsistencias);

app.delete('/asistencias', async (req, res) => {
    try {
        await pool.query('TRUNCATE TABLE asistencias');
        res.json({ success: true, message: 'Historial de asistencias reiniciado' });
    } catch (error) {
        console.error('ERROR REINICIAR ASISTENCIAS:', error);
        res.status(500).json({ success: false, message: error.sqlMessage || 'Error al reiniciar asistencias' });
    }
});

app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Ruta no encontrada' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});

module.exports = app;