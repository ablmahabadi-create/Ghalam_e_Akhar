@echo off
cd /d C:\Projects\Ghalam_e_Akhar\backend
dotnet build QalamAkhar.sln
dotnet test QalamAkhar.sln --no-restore