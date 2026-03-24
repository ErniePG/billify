"""
Modelo de Ítem de Factura (InvoiceItem)
Encapsula el acceso a datos de la tabla 'invoice_items' (antes 'facturas_items').
"""

from app.models.BaseModel import BaseModel


class InvoiceItem(BaseModel):
    """
    Modelo para la tabla invoice_items.
    Columnas migradas:
      - factura_id         → invoice_id
      - producto_id        → product_id
      - codigo_producto    → product_code
      - nombre_producto    → product_name
      - descripcion        → description
      - cantidad           → quantity
      - unidad_medida      → unit_of_measure
      - precio_unitario    → unit_price
      - descuento_porcentaje → discount_percent
      - descuento_monto    → discount_amount
      - aplica_itbis       → has_tax
      - tasa_itbis         → tax_rate
      - itbis              → tax_amount
      - orden              → sort_order
    """

    TABLE_NAME = 'invoice_items'

    def get_by_invoice(self, invoice_id):
        """
        Retorna todos los ítems de una factura ordenados por sort_order.
        invoice_id (antes factura_id).
        """
        result = self._table() \
            .select('*') \
            .eq('invoice_id', invoice_id) \
            .order('sort_order') \
            .execute()
        return result.data or []

    def create_items_bulk(self, items: list):
        """
        Inserta múltiples ítems de una vez.
        Más eficiente que insertar uno a uno.
        """
        if not items:
            return []
        result = self._table().insert(items).execute()
        return result.data or []

    def delete_by_invoice(self, invoice_id):
        """
        Elimina todos los ítems de una factura.
        Útil al hacer rollback de una factura fallida.
        """
        self._table() \
            .delete() \
            .eq('invoice_id', invoice_id) \
            .execute()

    def prepare_item(self, invoice_id, product, quantity,
                     discount_percent=0, sort_order=0):
        """
        Prepara el diccionario de un ítem para insertar.
        Centraliza el mapeo de campos del producto a los campos del ítem.

        Args:
            invoice_id: ID de la factura
            product: Diccionario del producto (con campos migrados: name, code, price, etc.)
            quantity: Cantidad solicitada
            discount_percent: Descuento del ítem
            sort_order: Orden de aparición en la factura

        Returns:
            dict listo para insertar en invoice_items
        """
        from decimal import Decimal, ROUND_HALF_UP

        qty = Decimal(str(quantity))
        price = Decimal(str(product['price']))      # price (antes precio)
        disc_pct = Decimal(str(discount_percent))
        # tax_rate (antes tasa_itbis)
        tax_pct = Decimal(str(product.get('tax_rate', 18)))

        gross = qty * price
        discount_amount = (gross * disc_pct / 100).quantize(
            Decimal('0.01'), rounding=ROUND_HALF_UP
        )
        subtotal = gross - discount_amount

        tax_amount = Decimal('0.00')
        # has_tax (antes itbis)
        if product.get('has_tax', True):
            tax_amount = (subtotal * tax_pct / 100).quantize(
                Decimal('0.01'), rounding=ROUND_HALF_UP
            )

        total = subtotal + tax_amount

        return {
            'invoice_id': invoice_id,               # invoice_id (antes factura_id)
            'product_id': product['id'],             # product_id (antes producto_id)
            'product_code': product['code'],         # product_code (antes codigo_producto)
            'product_name': product['name'],         # product_name (antes nombre_producto)
            'description': product.get('description', ''),
            'quantity': float(qty),                  # quantity (antes cantidad)
            'unit_of_measure': product.get('unit_of_measure', 'unidad'),
            'unit_price': float(price),              # unit_price (antes precio_unitario)
            'discount_percent': float(disc_pct),
            'discount_amount': float(discount_amount),
            'has_tax': product.get('has_tax', True), # has_tax (antes aplica_itbis)
            'tax_rate': float(tax_pct),              # tax_rate (antes tasa_itbis)
            'tax_amount': float(tax_amount),         # tax_amount (antes itbis)
            'subtotal': float(subtotal),
            'total': float(total),
            'sort_order': sort_order                 # sort_order (antes orden)
        }