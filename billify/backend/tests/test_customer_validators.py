from app.routes.customers_routes import CustomerModel, CustomerValidationService
from app.utils.validators import validate_cedula_rd


def test_validate_cedula_accepts_any_11_digit_value():
    cedula = '564-5656564-5'

    assert validate_cedula_rd(cedula) is True
    assert CustomerValidationService.validate_cedula(cedula) is True


def test_customer_model_drops_only_the_missing_optional_column():
    payload = {
        'name': 'Cliente Demo',
        'preferred_currency': 'USD',
        'retention_rate': 0,
    }

    fallback_data, removed_fields = CustomerModel._drop_unsupported_customer_fields(
        payload,
        Exception("Could not find the 'preferred_currency' column of 'customers' in the schema cache"),
    )

    assert removed_fields == ['preferred_currency']
    assert 'preferred_currency' not in fallback_data
    assert fallback_data['retention_rate'] == 0
