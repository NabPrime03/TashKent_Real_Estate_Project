from django.urls import path
from .views import (
    BuyerVerificationStatusView,
    DealerVerificationStatusView,
    OtpSendView,
    OtpVerifyView,
    VerificationSubmitView,
)

urlpatterns = [
    path('dealer/', DealerVerificationStatusView.as_view(), name='dealer_verification_status'),
    path('buyer/', BuyerVerificationStatusView.as_view(), name='buyer_verification_status'),
    path('submit/', VerificationSubmitView.as_view(), name='verification_submit'),
    path('otp/send/', OtpSendView.as_view(), name='otp_send'),
    path('otp/verify/', OtpVerifyView.as_view(), name='otp_verify'),
]
