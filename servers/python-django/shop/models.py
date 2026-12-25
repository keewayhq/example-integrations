from django.db import models


class Order(models.Model):
    reference = models.CharField(max_length=100, unique=True)
    session_id = models.CharField(max_length=128)
    paid_at = models.DateTimeField(null=True)

    @property
    def status(self):
        return "paid" if self.paid_at else "pending"
