from rest_framework import serializers
from .models import RegistrationKey

class RegistrationKeySerializer(serializers.ModelSerializer):
    class Meta:
        model = RegistrationKey
        fields = '__all__'
