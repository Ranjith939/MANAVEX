from django.db import models


class Inquiry(models.Model):
    """A project inquiry from the studio page's contact form.

    Stored first, emailed second: if the notification email fails, the lead is
    still in /admin/.
    """

    class Kind(models.TextChoices):
        SOFTWARE = "software", "Custom software / web platform"
        AI = "ai", "AI / ML or agentic AI"
        IOT = "iot", "IoT / embedded"
        SECURITY = "security", "Security / infrastructure"
        THREE_D = "3d", "3D / visualization"
        OTHER = "other", "Something else"

    name = models.CharField(max_length=120)
    email = models.EmailField()
    company = models.CharField(max_length=160, blank=True)
    kind = models.CharField("project type", max_length=20, choices=Kind.choices, default=Kind.SOFTWARE)
    message = models.TextField(max_length=4000)
    created_at = models.DateTimeField(auto_now_add=True)
    handled = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "inquiries"

    def __str__(self):
        return f"{self.name} <{self.email}> — {self.get_kind_display()}"
