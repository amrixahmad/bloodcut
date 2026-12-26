# What Bloodcut needs at run time: a C library at least as new as the one it was built with (hence Arch), fonts, and
# FFmpeg for <video> clips. The program itself is mounted.
FROM archlinux:latest
RUN pacman -Syu --noconfirm --needed fontconfig noto-fonts ttf-dejavu ttf-liberation ffmpeg && pacman -Scc --noconfirm
