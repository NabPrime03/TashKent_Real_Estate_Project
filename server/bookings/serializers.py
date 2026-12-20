from rest_framework import serializers
from .models import Booking


class BookingSerializer(serializers.ModelSerializer):
    plot_number = serializers.CharField(source='plot.plot_number', read_only=True)
    layout_name = serializers.CharField(source='plot.layout.name', read_only=True)
    project_name = serializers.CharField(source='plot.layout.project.name', read_only=True)
    plot_area_sqft = serializers.DecimalField(
        source='plot.area_sqft', max_digits=12, decimal_places=2, read_only=True
    )
    total_fraction_units = serializers.IntegerField(
        source='plot.total_fraction_units', read_only=True
    )
    invoice_id = serializers.SerializerMethodField()
    payment_status = serializers.SerializerMethodField()
    payment_mode = serializers.SerializerMethodField()
    emi_months = serializers.SerializerMethodField()
    emi_plan = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = '__all__'
        read_only_fields = [
            'user',
            'quoted_amount',
            'booking_ref',
            'agreement_accepted_at',
            'lock_end_date',
            'status',
        ]

    def _latest_payment(self, obj):
        payments = list(obj.payments.all())
        if not payments:
            return None
        return max(payments, key=lambda p: p.id)

    def get_invoice_id(self, obj):
        p = self._latest_payment(obj)
        return p.invoice_id if p else None

    def get_payment_status(self, obj):
        p = self._latest_payment(obj)
        return p.status if p else None

    def get_payment_mode(self, obj):
        if hasattr(obj, 'emi_plan') and obj.emi_plan:
            return 'emi'
        p = self._latest_payment(obj)
        return p.payment_mode if p else 'full'

    def get_emi_months(self, obj):
        if hasattr(obj, 'emi_plan') and obj.emi_plan:
            return obj.emi_plan.total_months
        p = self._latest_payment(obj)
        return p.emi_months if p else None

    def get_emi_plan(self, obj):
        plan = getattr(obj, 'emi_plan', None)
        if not plan:
            return None
        installments = sorted(
            plan.installments.all(), key=lambda i: i.installment_number
        )
        next_inst = next(
            (i for i in installments if i.status in ('overdue', 'pending', 'upcoming')),
            None,
        )
        overdue_count = sum(1 for i in installments if i.status == 'overdue')
        return {
            'id': plan.id,
            'total_months': plan.total_months,
            'monthly_amount': str(plan.monthly_amount),
            'total_paid_amount': str(plan.total_paid_amount),
            'paid_installments_count': plan.paid_installments_count,
            'autopay_enabled': plan.autopay_enabled,
            'status': plan.status,
            'start_date': plan.start_date.isoformat(),
            'end_date': plan.end_date.isoformat(),
            'next_installment_id': next_inst.id if next_inst else None,
            'next_installment_number': next_inst.installment_number if next_inst else None,
            'next_installment_status': next_inst.status if next_inst else None,
            'next_due_date': next_inst.due_date.isoformat() if next_inst else None,
            'overdue_count': overdue_count,
            'installments': [
                {
                    'id': inst.id,
                    'installment_number': inst.installment_number,
                    'amount': str(inst.amount),
                    'due_date': inst.due_date.isoformat() if inst.due_date else None,
                    'paid_at': inst.paid_at.isoformat() if inst.paid_at else None,
                    'status': inst.status,
                }
                for inst in installments
            ],
        }

    def validate_fraction_units(self, v):
        if v <= 0:
            raise serializers.ValidationError('Fraction units must be greater than zero.')
        return v
