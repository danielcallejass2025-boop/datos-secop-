const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());

const PORT = 3000;

app.get("/api/dashboard", async (req, res) => {

try {

const response = await fetch(
"   ?$limit=1000"
);

const data = await response.json();

const totalContratos = data.length;

const valorTotal = data.reduce((sum, contrato) =>
sum + Number(contrato.valor_del_contrato || 0), 0);

res.json({
total_contratos: totalContratos,
valor_total: valorTotal
});

} catch (error) {

res.status(500).json({
error: "Error obteniendo datos"
});

}

});

app.listen(PORT, () => {
console.log(`API corriendo en http://localhost:${PORT}`);
});