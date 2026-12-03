@echo off
cd /d C:\Projects\Ghalam_e_Akhar\backend
dotnet restore QalamAkhar.slnx
dotnet build QalamAkhar.slnx
dotnet test QalamAkhar.Tests\QalamAkhar.Tests.csproj --no-restore