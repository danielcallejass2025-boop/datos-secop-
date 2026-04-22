from fpdf import FPDF
from io import BytesIO
from datetime import datetime
from sqlalchemy.orm import Session
from . import models

class PDFReport(FPDF):
    def header(self):
        # Logo o título
        self.set_font('Arial', 'B', 16)
        self.set_text_color(14, 165, 233)  # Color azul #0ea5e9
        self.cell(0, 10, 'Dashboard SECOP - Gobernación de Risaralda', 0, 1, 'C')
        self.set_font('Arial', '', 10)
        self.set_text_color(100, 100, 100)
        self.cell(0, 5, 'Reporte de Contratación Pública', 0, 1, 'C')
        self.ln(5)
        # Línea decorativa
        self.set_draw_color(14, 165, 233)
        self.line(10, 35, 200, 35)
        self.ln(10)
    
    def footer(self):
        self.set_y(-15)
        self.set_font('Arial', 'I', 8)
        self.set_text_color(128, 128, 128)
        self.cell(0, 10, f'Página {self.page_no()}', 0, 0, 'C')
    
    def chapter_title(self, title):
        self.set_font('Arial', 'B', 12)
        self.set_text_color(14, 165, 233)
        self.cell(0, 10, title, 0, 1, 'L')
        self.set_draw_color(226, 232, 240)
        self.line(10, self.get_y(), 200, self.get_y())
        self.ln(5)
    
    def add_stat_card(self, label, value):
        self.set_font('Arial', '', 10)
        self.set_text_color(100, 100, 100)
        self.cell(60, 8, label, 0, 0)
        self.set_font('Arial', 'B', 12)
        self.set_text_color(14, 165, 233)
        self.cell(60, 8, value, 0, 1, 'R')
        self.set_font('Arial', '', 10)

def generate_contract_report(db: Session, filters: dict = None) -> BytesIO:
    """Generar reporte PDF de contratos usando FPDF2"""
    
    # Obtener datos
    query = db.query(models.Contract)
    
    if filters:
        if filters.get("estado"):
            query = query.filter(models.Contract.estado == filters["estado"])
        if filters.get("municipio"):
            query = query.filter(models.Contract.municipio == filters["municipio"])
    
    contracts = query.all()
    
    # Calcular estadísticas
    total_contratos = len(contracts)
    total_valor = sum(c.valor_contrato for c in contracts if c.valor_contrato)
    proveedores_unicos = len(set(c.proveedor for c in contracts if c.proveedor))
    
    # Crear PDF
    pdf = PDFReport()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)
    
    # Fecha de generación
    pdf.set_font('Arial', '', 9)
    pdf.set_text_color(128, 128, 128)
    pdf.cell(0, 5, f"Generado: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}", 0, 1, 'R')
    pdf.ln(5)
    
    # Estadísticas principales
    pdf.chapter_title('Indicadores Clave')
    pdf.add_stat_card('Total Contratos:', f'{total_contratos:,}')
    pdf.add_stat_card('Valor Total:', f'${total_valor:,.0f} COP')
    pdf.add_stat_card('Proveedores Únicos:', f'{proveedores_unicos:,}')
    pdf.ln(10)
    
    # Tabla de contratos
    pdf.chapter_title('Últimos 50 Contratos')
    
    # Encabezados de tabla
    pdf.set_font('Arial', 'B', 9)
    pdf.set_fill_color(14, 165, 233)
    pdf.set_text_color(255, 255, 255)
    pdf.cell(40, 6, 'Número', 1, 0, 'L', 1)
    pdf.cell(60, 6, 'Proveedor', 1, 0, 'L', 1)
    pdf.cell(35, 6, 'Valor', 1, 0, 'R', 1)
    pdf.cell(35, 6, 'Estado', 1, 0, 'L', 1)
    pdf.cell(20, 6, 'Municipio', 1, 1, 'L', 1)
    
    # Filas de contratos
    pdf.set_font('Arial', '', 8)
    pdf.set_text_color(0, 0, 0)
    
    for i, c in enumerate(contracts[:50]):
        # Color alternado para filas
        if i % 2 == 0:
            pdf.set_fill_color(247, 250, 252)
        else:
            pdf.set_fill_color(255, 255, 255)
        
        numero = c.numero_contrato or 'N/A'
        proveedor = (c.proveedor or '')[:35]
        valor = f'${c.valor_contrato:,.0f}' if c.valor_contrato else '$0'
        estado = (c.estado or '')[:20]
        municipio = (c.municipio or '')[:15]
        
        pdf.cell(40, 5, numero, 1, 0, 'L')
        pdf.cell(60, 5, proveedor, 1, 0, 'L')
        pdf.cell(35, 5, valor, 1, 0, 'R')
        pdf.cell(35, 5, estado, 1, 0, 'L')
        pdf.cell(20, 5, municipio, 1, 1, 'L')
    
    # Footer adicional
    pdf.ln(10)
    pdf.set_font('Arial', 'I', 8)
    pdf.set_text_color(128, 128, 128)
    pdf.multi_cell(0, 5, 'Reporte generado automáticamente por el Dashboard SECOP.\nGobernación de Risaralda - Datos sujetos a actualización.')
    
    # Guardar en buffer
    pdf_buffer = BytesIO()
    pdf_output = pdf.output(dest='S')
    if isinstance(pdf_output, str):
        pdf_output = pdf_output.encode('latin-1')
    pdf_buffer.write(pdf_output)
    pdf_buffer.seek(0)
    
    return pdf_buffer