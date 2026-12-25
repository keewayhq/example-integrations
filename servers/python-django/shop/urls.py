from django.conf import settings
from django.urls import path
from django.views.static import serve

from . import views

urlpatterns = [
    path("api/products", views.products),
    path("api/checkout", views.checkout),
    path("api/orders/<str:reference>", views.order_status),
    path("webhooks/keeway", views.webhook),
    path("", serve, {"document_root": settings.CLIENT_DIR, "path": "index.html"}),
    path("<path:path>", serve, {"document_root": settings.CLIENT_DIR}),
]
