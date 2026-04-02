#!/usr/bin/env python3
"""
Video Editor - Premiere Pro Style UI
====================================
Professional video editor with Adobe Premiere Pro inspired layout:
- Dual monitors: Source (left) + Program (right)
- Timeline with video/audio tracks
- Transport controls (play, pause, frame step)
- Timecode display
- Project panel on left

Usage:
    python3 video_editor_premiere.py

Dependencies:
    pip install opencv-python numpy customtkinter pillow
"""

import os
import sys
import json
import threading
import argparse
from dataclasses import dataclass
from typing import Optional, Callable, List, Tuple
from pathlib import Path
from datetime import datetime

try:
    import cv2
    import numpy as np
    CV2_AVAILABLE = True
except ImportError:
    CV2_AVAILABLE = False
    print("ERROR: OpenCV required. Install: pip install opencv-python")
    sys.exit(1)

try:
    from PIL import Image
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False

try:
    import customtkinter as ctk
    from customtkinter import (
        CTk, CTkFrame, CTkButton, CTkLabel, CTkEntry, CTkSwitch,
        CTkProgressBar, CTkSlider, CTkScrollableFrame, CTkImage
    )
    CTK_AVAILABLE = True
except ImportError:
    CTK_AVAILABLE = False

try:
    from tkinter import filedialog
    TKINTER_AVAILABLE = True
except ImportError:
    TKINTER_AVAILABLE = False

# =============================================================================
# COLOR SCHEME - "Dark Professional"
# =============================================================================

COLORS = {
    "bg_app": "#1a1a1a",
    "bg_panel": "#252525",
    "bg_card": "#2d2d2d",
    "bg_input": "#1e1e1e",
    "bg_track": "#1f1f1f",
    "bg_track_alt": "#262626",
    
    "accent_blue": "#3b82f6",
    "accent_violet": "#7c3aed",
    "accent_cyan": "#06b6d4",
    
    "text_primary": "#f1f5f9",
    "text_secondary": "#94a3b8",
    "text_muted": "#64748b",
    
    "track_video": "#3b82f6",
    "track_audio": "#06b6d4",
    "playhead": "#ffffff",
    
    "border": "#3f3f3f",
    "border_light": "#4a4a4a",
}

VIDEO_FORMATS = [
    ("MP4 files", "*.mp4 *.m4v"), ("AVI files", "*.avi"),
    ("MOV files", "*.mov"), ("MKV files", "*.mkv"),
    ("WebM files", "*.webm"), ("All video files", "*.mp4 *.avi *.mov *.mkv *.webm"),
    ("All files", "*.*")
]

# =============================================================================
# DATA CLASSES & PROCESSING
# =============================================================================

@dataclass
class VideoInfo:
    path: str
    width: int
    height: int
    fps: float
    frame_count: int
    duration: float


@dataclass
class Keyframe:
    """Keyframe for animation (time, value)"""
    time: float
    value: float


@dataclass
class TextOverlay:
    """Text overlay with keyframes like After Effects"""
    text: str
    start_time: float
    end_time: float
    pos_x: List[Keyframe]  # Position X animation
    pos_y: List[Keyframe]  # Position Y animation  
    scale: List[Keyframe]  # Scale animation
    opacity: List[Keyframe]  # Opacity animation
    color: Tuple[int, int, int] = (255, 255, 255)
    font_scale: float = 1.0


@dataclass
class TimelineClip:
    """Clip on timeline with in/out points"""
    name: str
    path: str
    start_on_timeline: float  # Where clip starts on timeline
    in_point: float  # Start time in source video
    out_point: float  # End time in source video
    duration: float  # out_point - in_point
    track: int = 0  # Track number

class VideoProcessor:
    def __init__(self, progress_callback=None):
        self.progress_callback = progress_callback
        self._cancelled = False
    
    def cancel(self): self._cancelled = True
    def reset(self): self._cancelled = False
    
    def get_video_info(self, path: str) -> VideoInfo:
        cap = cv2.VideoCapture(path)
        if not cap.isOpened():
            raise ValueError(f"Cannot open: {path}")
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        fps = cap.get(cv2.CAP_PROP_FPS)
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        duration = frame_count / fps if fps > 0 else 0
        cap.release()
        return VideoInfo(path, width, height, fps, frame_count, duration)
    
    def get_frame_at_time(self, path: str, time_sec: float) -> Optional[np.ndarray]:
        cap = cv2.VideoCapture(path)
        if not cap.isOpened(): return None
        fps = cap.get(cv2.CAP_PROP_FPS)
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(time_sec * fps))
        ret, frame = cap.read()
        cap.release()
        return frame if ret else None

    def apply_text_with_keyframes(self, frame: np.ndarray, text_overlay: TextOverlay, 
                                   current_time: float) -> np.ndarray:
        """Apply text with animated keyframes like After Effects"""
        if current_time < text_overlay.start_time or current_time > text_overlay.end_time:
            return frame
        
        # Interpolate values from keyframes
        def interpolate(keyframes: List[Keyframe], time: float) -> float:
            if not keyframes:
                return 0
            if len(keyframes) == 1:
                return keyframes[0].value
            # Find surrounding keyframes
            for i in range(len(keyframes) - 1):
                k1, k2 = keyframes[i], keyframes[i + 1]
                if k1.time <= time <= k2.time:
                    # Linear interpolation
                    t = (time - k1.time) / (k2.time - k1.time) if k2.time > k1.time else 0
                    return k1.value + t * (k2.value - k1.value)
            return keyframes[-1].value if time > keyframes[-1].time else keyframes[0].value
        
        x = int(interpolate(text_overlay.pos_x, current_time))
        y = int(interpolate(text_overlay.pos_y, current_time))
        scale = interpolate(text_overlay.scale, current_time)
        opacity = interpolate(text_overlay.opacity, current_time)
        
        if opacity <= 0:
            return frame
        
        h, w = frame.shape[:2]
        x = max(0, min(w - 10, x))
        y = max(0, min(h - 10, y))
        
        font = cv2.FONT_HERSHEY_SIMPLEX
        font_scale = text_overlay.font_scale * scale
        thickness = max(1, int(2 * scale))
        
        (text_w, text_h), _ = cv2.getTextSize(text_overlay.text, font, font_scale, thickness)
        
        # Background with opacity
        if opacity < 1:
            overlay = frame.copy()
            cv2.rectangle(overlay, (x - 5, y - text_h - 5), (x + text_w + 5, y + 5), (0, 0, 0), -1)
            cv2.addWeighted(overlay, opacity, frame, 1 - opacity, 0, frame)
        else:
            cv2.rectangle(frame, (x - 5, y - text_h - 5), (x + text_w + 5, y + 5), (0, 0, 0), -1)
        
        # Text
        color = tuple(int(c * opacity) for c in text_overlay.color)
        cv2.putText(frame, text_overlay.text, (x, y), font, font_scale, color, thickness)
        
        return frame

    def remove_object_inpaint(self, frame: np.ndarray, mask: np.ndarray) -> np.ndarray:
        """Content-Aware Fill using OpenCV inpainting"""
        # Convert mask to proper format
        if len(mask.shape) == 3:
            mask = cv2.cvtColor(mask, cv2.COLOR_BGR2GRAY)
        _, mask = cv2.threshold(mask, 127, 255, cv2.THRESH_BINARY)
        
        # Inpaint using Navier-Stokes or Telea method
        result = cv2.inpaint(frame, mask, 3, cv2.INPAINT_NS)
        return result

    def create_removal_mask(self, frame: np.ndarray, x: int, y: int, w: int, h: int) -> np.ndarray:
        """Create mask for object removal"""
        mask = np.zeros(frame.shape[:2], dtype=np.uint8)
        cv2.rectangle(mask, (x, y), (x + w, y + h), 255, -1)
        return mask

# =============================================================================
# EFFECTS PANEL - Like After Effects
# =============================================================================

class EffectsPanel(CTkFrame):
    """Effects panel with presets like After Effects"""
    
    def __init__(self, parent, on_apply_effect=None, **kwargs):
        super().__init__(parent, fg_color=COLORS["bg_panel"], width=250, **kwargs)
        
        self.on_apply_effect = on_apply_effect
        
        # Header
        header = CTkFrame(self, fg_color=COLORS["bg_card"], height=32)
        header.pack(fill="x")
        header.pack_propagate(False)
        CTkLabel(header, text="  Effects", font=ctk.CTkFont(size=11, weight="bold"),
                text_color=COLORS["text_primary"]).pack(side="left")
        
        # Effects list
        self.effects_frame = CTkScrollableFrame(self, fg_color="transparent",
                                              scrollbar_button_color=COLORS["accent_blue"])
        self.effects_frame.pack(fill="both", expand=True, padx=5, pady=5)
        
        # Preset effects
        effects = [
            ("🎨 Color Grade", "color_grade"),
            ("💧 Gaussian Blur", "blur"),
            ("🔍 Sharpen", "sharpen"),
            ("🎬 LUT: Cinematic", "lut_cinematic"),
            ("🌈 LUT: Warm", "lut_warm"),
            ("❄️ LUT: Cool", "lut_cool"),
            ("📹 Stabilize", "stabilize"),
            ("🔄 Reverse", "reverse"),
            ("⏱️ Speed 2x", "speed_2x"),
            ("⏱️ Slow 0.5x", "speed_half"),
        ]
        
        for name, effect_id in effects:
            btn = CTkButton(self.effects_frame, text=name, anchor="w",
                          height=36, corner_radius=6,
                          fg_color=COLORS["bg_card"], hover_color=COLORS["accent_blue"],
                          text_color=COLORS["text_primary"], font=ctk.CTkFont(size=11),
                          command=lambda e=effect_id: self._apply(e))
            btn.pack(fill="x", pady=2)
        
        # Content-Aware section
        CTkLabel(self.effects_frame, text="Content-Aware", 
                font=ctk.CTkFont(size=11, weight="bold"),
                text_color=COLORS["text_secondary"]).pack(anchor="w", pady=(15,5))
        
        CTkButton(self.effects_frame, text="🧹 Remove Object", anchor="w",
                 height=36, corner_radius=6,
                 fg_color=COLORS["accent_violet"], hover_color=COLORS["accent_blue"],
                 text_color="white", font=ctk.CTkFont(size=11),
                 command=lambda: self._apply("remove_object")).pack(fill="x", pady=2)
    
    def _apply(self, effect_id: str):
        if self.on_apply_effect:
            self.on_apply_effect(effect_id)


# =============================================================================
# TEXT EDITOR PANEL - After Effects Style
# =============================================================================

class TextEditorPanel(CTkFrame):
    """Text editor with keyframes like After Effects"""
    
    def __init__(self, parent, on_add_text=None, **kwargs):
        super().__init__(parent, fg_color=COLORS["bg_panel"], **kwargs)
        
        self.on_add_text = on_add_text
        self.current_text_overlay: Optional[TextOverlay] = None
        
        # Header
        header = CTkFrame(self, fg_color=COLORS["bg_card"], height=32)
        header.pack(fill="x")
        header.pack_propagate(False)
        CTkLabel(header, text="  Text + Keyframes", 
                font=ctk.CTkFont(size=11, weight="bold"),
                text_color=COLORS["text_primary"]).pack(side="left")
        
        # Text input
        content = CTkFrame(self, fg_color="transparent")
        content.pack(fill="both", expand=True, padx=10, pady=10)
        
        CTkLabel(content, text="Text:", font=ctk.CTkFont(size=11),
                text_color=COLORS["text_secondary"]).pack(anchor="w")
        
        self.text_entry = CTkEntry(content, placeholder_text="Enter text...",
                                  height=32, corner_radius=6,
                                  fg_color=COLORS["bg_input"],
                                  text_color=COLORS["text_primary"])
        self.text_entry.pack(fill="x", pady=(0, 10))
        
        # Position
        pos_frame = CTkFrame(content, fg_color="transparent")
        pos_frame.pack(fill="x", pady=5)
        
        CTkLabel(pos_frame, text="Position X:", font=ctk.CTkFont(size=10),
                text_color=COLORS["text_muted"]).pack(side="left")
        self.pos_x_slider = CTkSlider(pos_frame, from_=0, to=1920, number_of_steps=192,
                                     progress_color=COLORS["accent_blue"],
                                     button_color=COLORS["accent_violet"])
        self.pos_x_slider.pack(side="left", fill="x", expand=True, padx=5)
        self.pos_x_slider.set(960)
        
        CTkLabel(pos_frame, text="Y:", font=ctk.CTkFont(size=10),
                text_color=COLORS["text_muted"]).pack(side="left")
        self.pos_y_slider = CTkSlider(pos_frame, from_=0, to=1080, number_of_steps=108,
                                     progress_color=COLORS["accent_blue"],
                                     button_color=COLORS["accent_violet"])
        self.pos_y_slider.pack(side="left", fill="x", expand=True, padx=5)
        self.pos_y_slider.set(540)
        
        # Scale & Opacity
        CTkLabel(content, text="Scale:", font=ctk.CTkFont(size=10),
                text_color=COLORS["text_muted"]).pack(anchor="w", pady=(10,0))
        self.scale_slider = CTkSlider(content, from_=0.1, to=3, number_of_steps=30,
                                     progress_color=COLORS["accent_blue"])
        self.scale_slider.pack(fill="x")
        self.scale_slider.set(1.0)
        
        CTkLabel(content, text="Opacity:", font=ctk.CTkFont(size=10),
                text_color=COLORS["text_muted"]).pack(anchor="w", pady=(10,0))
        self.opacity_slider = CTkSlider(content, from_=0, to=1, number_of_steps=100,
                                       progress_color=COLORS["accent_blue"])
        self.opacity_slider.pack(fill="x")
        self.opacity_slider.set(1.0)
        
        # Time range
        time_frame = CTkFrame(content, fg_color="transparent")
        time_frame.pack(fill="x", pady=10)
        
        CTkLabel(time_frame, text="Start:", font=ctk.CTkFont(size=10),
                text_color=COLORS["text_muted"]).pack(side="left")
        self.start_entry = CTkEntry(time_frame, width=60, height=28,
                                   fg_color=COLORS["bg_input"],
                                   text_color=COLORS["text_primary"])
        self.start_entry.pack(side="left", padx=5)
        self.start_entry.insert(0, "0")
        
        CTkLabel(time_frame, text="End:", font=ctk.CTkFont(size=10),
                text_color=COLORS["text_muted"]).pack(side="left")
        self.end_entry = CTkEntry(time_frame, width=60, height=28,
                                 fg_color=COLORS["bg_input"],
                                 text_color=COLORS["text_primary"])
        self.end_entry.pack(side="left", padx=5)
        self.end_entry.insert(0, "5")
        
        # Add button
        CTkButton(content, text="➕ Add Text Layer", height=40, corner_radius=8,
                 fg_color=COLORS["accent_blue"], hover_color=COLORS["accent_violet"],
                 text_color="white", font=ctk.CTkFont(size=12, weight="bold"),
                 command=self._add_text).pack(fill="x", pady=10)
    
    def _add_text(self):
        text = self.text_entry.get()
        if not text:
            return
        
        try:
            start = float(self.start_entry.get())
            end = float(self.end_entry.get())
        except ValueError:
            start, end = 0, 5
        
        # Create keyframes
        pos_x = [Keyframe(start, self.pos_x_slider.get()), Keyframe(end, self.pos_x_slider.get())]
        pos_y = [Keyframe(start, self.pos_y_slider.get()), Keyframe(end, self.pos_y_slider.get())]
        scale = [Keyframe(start, self.scale_slider.get()), Keyframe(end, self.scale_slider.get())]
        opacity = [Keyframe(start, self.opacity_slider.get()), Keyframe(end, self.opacity_slider.get())]
        
        overlay = TextOverlay(
            text=text,
            start_time=start,
            end_time=end,
            pos_x=pos_x,
            pos_y=pos_y,
            scale=scale,
            opacity=opacity
        )
        
        if self.on_add_text:
            self.on_add_text(overlay)


# =============================================================================
# TIMECODE DISPLAY
# =============================================================================

class TimecodeDisplay(CTkFrame):
    """Professional timecode display HH:MM:SS:FF"""
    
    def __init__(self, parent, **kwargs):
        super().__init__(parent, fg_color=COLORS["bg_panel"], corner_radius=4, **kwargs)
        
        self.time_label = CTkLabel(
            self, text="00:00:00:00",
            font=ctk.CTkFont(family="Consolas", size=24, weight="bold"),
            text_color=COLORS["text_primary"]
        )
        self.time_label.pack(padx=15, pady=8)
        
        self.duration_label = CTkLabel(
            self, text="/ 00:00:00:00",
            font=ctk.CTkFont(size=12),
            text_color=COLORS["text_muted"]
        )
        self.duration_label.place(relx=0.98, rely=0.5, anchor="e")
    
    def set_time(self, seconds: float, fps: float = 30):
        frames = int((seconds % 1) * fps)
        secs = int(seconds) % 60
        mins = (int(seconds) // 60) % 60
        hours = int(seconds) // 3600
        self.time_label.configure(text=f"{hours:02d}:{mins:02d}:{secs:02d}:{frames:02d}")
    
    def set_duration(self, seconds: float, fps: float = 30):
        frames = int((seconds % 1) * fps)
        secs = int(seconds) % 60
        mins = (int(seconds) // 60) % 60
        hours = int(seconds) // 3600
        self.duration_label.configure(text=f"/ {hours:02d}:{mins:02d}:{secs:02d}:{frames:02d}")

# =============================================================================
# VIDEO MONITOR
# =============================================================================

class VideoMonitor(CTkFrame):
    """Video monitor panel (Source or Program)"""
    
    def __init__(self, parent, title: str, **kwargs):
        super().__init__(parent, fg_color=COLORS["bg_panel"], corner_radius=4, **kwargs)
        
        self.title = title
        self.current_frame: Optional[np.ndarray] = None
        
        # Header
        header = CTkFrame(self, fg_color=COLORS["bg_card"], height=28, corner_radius=0)
        header.pack(fill="x")
        header.pack_propagate(False)
        
        CTkLabel(header, text=f"  {title}", font=ctk.CTkFont(size=11),
                text_color=COLORS["text_secondary"]).pack(side="left")
        
        # Video display area
        self.display = CTkFrame(self, fg_color=COLORS["bg_app"], corner_radius=0)
        self.display.pack(fill="both", expand=True, padx=2, pady=2)
        
        self.image_label = CTkLabel(self.display, text="No video",
                                     font=ctk.CTkFont(size=14),
                                     text_color=COLORS["text_muted"])
        self.image_label.place(relx=0.5, rely=0.5, anchor="center")
        
        # Info overlay
        self.info_label = CTkLabel(self.display, text="",
                                   font=ctk.CTkFont(size=10),
                                   text_color=COLORS["text_muted"])
        self.info_label.place(relx=0.98, rely=0.98, anchor="se")
    
    def set_frame(self, frame: np.ndarray, max_size=(480, 270)):
        if not PIL_AVAILABLE: return
        
        self.current_frame = frame
        h, w = frame.shape[:2]
        
        # Scale to fit
        scale = min(max_size[0]/w, max_size[1]/h)
        if scale < 1:
            w, h = int(w*scale), int(h*scale)
            frame = cv2.resize(frame, (w, h))
        
        # Convert to PIL
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        pil_img = Image.fromarray(rgb)
        ctk_img = CTkImage(light_image=pil_img, dark_image=pil_img, size=(w, h))
        
        self.image_label.configure(image=ctk_img, text="")
        self.image_label.image = ctk_img
        self.info_label.configure(text=f"{w}x{h}")
    
    def clear(self):
        self.image_label.configure(text="No video", image=None)
        self.current_frame = None

# =============================================================================
# TRANSPORT CONTROLS
# =============================================================================

class TransportControls(CTkFrame):
    """Play, pause, step controls"""
    
    def __init__(self, parent, on_play=None, on_pause=None, on_step_fwd=None, 
                 on_step_back=None, on_beginning=None, on_end=None, **kwargs):
        super().__init__(parent, fg_color=COLORS["bg_panel"], corner_radius=4, **kwargs)
        
        self.on_play = on_play
        self.on_pause = on_pause
        self.on_step_fwd = on_step_fwd
        self.on_step_back = on_step_back
        
        # Button style
        btn_config = {
            "width": 36, "height": 32,
            "corner_radius": 4,
            "fg_color": COLORS["bg_card"],
            "hover_color": COLORS["accent_blue"],
            "text_color": COLORS["text_primary"],
            "font": ctk.CTkFont(size=14)
        }
        
        # Buttons
        CTkButton(self, text="⏮", command=on_beginning, **btn_config).pack(side="left", padx=2)
        CTkButton(self, text="⏴", command=on_step_back, **btn_config).pack(side="left", padx=2)
        
        # Play/Pause (bigger)
        self.play_btn = CTkButton(self, text="▶", width=44, height=34,
                                   corner_radius=6, fg_color=COLORS["accent_blue"],
                                   hover_color=COLORS["accent_violet"],
                                   text_color="white", font=ctk.CTkFont(size=16, weight="bold"),
                                   command=self._toggle_play)
        self.play_btn.pack(side="left", padx=4)
        
        CTkButton(self, text="⏵", command=on_step_fwd, **btn_config).pack(side="left", padx=2)
        CTkButton(self, text="⏭", command=on_end, **btn_config).pack(side="left", padx=2)
        
        self.is_playing = False
    
    def _toggle_play(self):
        self.is_playing = not self.is_playing
        if self.is_playing:
            self.play_btn.configure(text="⏸")
            if self.on_play: self.on_play()
        else:
            self.play_btn.configure(text="▶")
            if self.on_pause: self.on_pause()

# =============================================================================
# TIMELINE
# =============================================================================

class Timeline(CTkFrame):
    """Professional timeline with tracks and playhead"""
    
    def __init__(self, parent, on_seek=None, **kwargs):
        super().__init__(parent, fg_color=COLORS["bg_panel"], **kwargs)
        
        self.on_seek = on_seek
        self.duration = 0
        self.current_time = 0
        
        # Ruler with time markers
        self.ruler = CTkFrame(self, fg_color=COLORS["bg_card"], height=24)
        self.ruler.pack(fill="x")
        self.ruler.pack_propagate(False)
        
        CTkLabel(self.ruler, text="00:00:00  00:00:05  00:00:10  00:00:15  00:00:20",
                font=ctk.CTkFont(size=10), text_color=COLORS["text_muted"]).pack(side="left", padx=10)
        
        # Tracks container
        self.tracks_container = CTkFrame(self, fg_color=COLORS["bg_track"])
        self.tracks_container.pack(fill="both", expand=True)
        
        # Video track
        self.video_track_frame = CTkFrame(self.tracks_container, fg_color=COLORS["bg_track_alt"], height=50)
        self.video_track_frame.pack(fill="x", pady=1)
        self.video_track_frame.pack_propagate(False)
        
        CTkLabel(self.video_track_frame, text="V1", font=ctk.CTkFont(size=10, weight="bold"),
                text_color=COLORS["text_muted"], width=30).pack(side="left")
        
        self.video_clip = CTkFrame(self.video_track_frame, fg_color=COLORS["track_video"],
                                   corner_radius=2, width=200, height=40)
        self.video_clip.pack(side="left", padx=5)
        self.video_clip.pack_propagate(False)
        
        CTkLabel(self.video_clip, text="🎬 Video Clip", font=ctk.CTkFont(size=10),
                text_color="white").place(relx=0.5, rely=0.5, anchor="center")
        
        # Audio tracks
        for i in range(3):
            audio_frame = CTkFrame(self.tracks_container, fg_color=COLORS["bg_track"], height=30)
            audio_frame.pack(fill="x", pady=1)
            audio_frame.pack_propagate(False)
            
            CTkLabel(audio_frame, text=f"A{i+1}", font=ctk.CTkFont(size=9),
                    text_color=COLORS["text_muted"], width=30).pack(side="left")
        
        # Playhead line
        self.playhead = CTkFrame(self, fg_color=COLORS["playhead"], width=2, height=200)
        self.playhead.place(x=50, y=24)
    
    def set_duration(self, duration: float):
        self.duration = duration
        # Scale clip width based on duration
        width = min(600, max(100, duration * 30))
        self.video_clip.configure(width=int(width))
    
    def set_time(self, time: float):
        self.current_time = time
        if self.duration > 0:
            x = 50 + (time / self.duration) * 600
            self.playhead.place(x=int(x))

# =============================================================================
# PROJECT PANEL
# =============================================================================

class ProjectPanel(CTkFrame):
    """Left panel with recent files"""
    
    def __init__(self, parent, on_file_select=None, **kwargs):
        super().__init__(parent, fg_color=COLORS["bg_panel"], width=200, **kwargs)
        
        self.on_file_select = on_file_select
        
        # Header
        header = CTkFrame(self, fg_color=COLORS["bg_card"], height=32)
        header.pack(fill="x")
        header.pack_propagate(False)
        CTkLabel(header, text="  Project", font=ctk.CTkFont(size=11, weight="bold"),
                text_color=COLORS["text_primary"]).pack(side="left")
        
        # Import button
        CTkButton(header, text="+", width=28, height=24, corner_radius=4,
                 fg_color=COLORS["bg_input"], hover_color=COLORS["accent_blue"],
                 text_color=COLORS["text_primary"], font=ctk.CTkFont(size=14),
                 command=self._import).pack(side="right", padx=5)
        
        # File list
        self.list_frame = CTkScrollableFrame(self, fg_color="transparent",
                                           scrollbar_button_color=COLORS["accent_blue"])
        self.list_frame.pack(fill="both", expand=True, padx=5, pady=5)
        
        self.files = []
    
    def _import(self):
        path = filedialog.askopenfilename(filetypes=VIDEO_FORMATS)
        if path and self.on_file_select:
            self.on_file_select(path)
    
    def add_file(self, name: str, path: str):
        self.files.append((name, path))
        btn = CTkButton(self.list_frame, text=f"🎬 {name}",
                       anchor="w", height=32, corner_radius=4,
                       fg_color="transparent", hover_color=COLORS["bg_card"],
                       text_color=COLORS["text_primary"], font=ctk.CTkFont(size=11))
        btn.pack(fill="x", pady=1)
        btn.configure(command=lambda p=path: self.on_file_select(p) if self.on_file_select else None)

# =============================================================================
# MAIN APPLICATION
# =============================================================================

class PremiereStyleEditor(CTk):
    """Main application with Premiere Pro style layout"""
    
    def __init__(self):
        super().__init__()
        
        ctk.set_appearance_mode("dark")
        self.title("Video Editor - Premiere Style")
        self.geometry("1400x900")
        self.configure(fg_color=COLORS["bg_app"])
        
        self.processor = VideoProcessor()
        self.current_video: Optional[VideoInfo] = None
        self.playing = False
        self.current_time = 0.0
        self.text_overlays: List[TextOverlay] = []
        self.clips: List[TimelineClip] = []
        self.in_point = 0.0
        self.out_point = 0.0
        
        self._build_layout()
        self._load_sample_video()
    
    def _build_layout(self):
        # Main layout: Left | Center | Right
        self.grid_columnconfigure(0, weight=0, minsize=180)  # Project
        self.grid_columnconfigure(1, weight=1)               # Center (monitors + timeline)
        self.grid_columnconfigure(2, weight=0, minsize=250)  # Effects/Text
        self.grid_rowconfigure(0, weight=1)
        
        # LEFT - Project Panel
        self.project_panel = ProjectPanel(self, on_file_select=self._load_video)
        self.project_panel.grid(row=0, column=0, sticky="nsew", padx=(4,2), pady=4)
        
        # CENTER - Monitors + Timeline
        center = CTkFrame(self, fg_color=COLORS["bg_app"])
        center.grid(row=0, column=1, sticky="nsew", padx=2, pady=4)
        center.grid_columnconfigure(0, weight=1)
        center.grid_rowconfigure(0, weight=1)  # Monitors
        center.grid_rowconfigure(1, weight=0)  # Timeline
        
        # Monitors area
        monitors_frame = CTkFrame(center, fg_color=COLORS["bg_app"])
        monitors_frame.grid(row=0, column=0, sticky="nsew", pady=(0,2))
        monitors_frame.grid_columnconfigure(0, weight=1)  # Source
        monitors_frame.grid_columnconfigure(1, weight=0)  # Controls
        monitors_frame.grid_columnconfigure(2, weight=1)  # Program
        monitors_frame.grid_rowconfigure(0, weight=1)
        
        # Source Monitor
        self.source_monitor = VideoMonitor(monitors_frame, "Source")
        self.source_monitor.grid(row=0, column=0, sticky="nsew", padx=(0,2))
        
        # Center controls
        center_ctrl = CTkFrame(monitors_frame, fg_color=COLORS["bg_panel"], width=180)
        center_ctrl.grid(row=0, column=1, sticky="ns", padx=4)
        center_ctrl.grid_propagate(False)
        
        self.timecode = TimecodeDisplay(center_ctrl)
        self.timecode.pack(pady=15)
        
        # In/Out buttons
        inout_frame = CTkFrame(center_ctrl, fg_color="transparent")
        inout_frame.pack(pady=5)
        CTkButton(inout_frame, text="[ In", width=50, height=28, corner_radius=4,
                 fg_color=COLORS["bg_card"], hover_color=COLORS["accent_blue"],
                 command=self._set_in_point).pack(side="left", padx=2)
        CTkButton(inout_frame, text="Out ]", width=50, height=28, corner_radius=4,
                 fg_color=COLORS["bg_card"], hover_color=COLORS["accent_blue"],
                 command=self._set_out_point).pack(side="left", padx=2)
        
        self.transport = TransportControls(
            center_ctrl,
            on_play=self._on_play,
            on_pause=self._on_pause,
            on_step_back=lambda: self._seek(-1/30),
            on_step_fwd=lambda: self._seek(1/30),
            on_beginning=lambda: self._seek_absolute(0),
            on_end=lambda: self._seek_absolute(self.current_video.duration if self.current_video else 0)
        )
        self.transport.pack(pady=10)
        
        # Program Monitor
        self.program_monitor = VideoMonitor(monitors_frame, "Program")
        self.program_monitor.grid(row=0, column=2, sticky="nsew", padx=(2,0))
        
        # Timeline
        timeline_frame = CTkFrame(center, fg_color=COLORS["bg_panel"], height=200)
        timeline_frame.grid(row=1, column=0, sticky="ew", pady=(2,0))
        timeline_frame.grid_propagate(False)
        
        self.timeline = Timeline(timeline_frame, on_seek=self._on_timeline_seek)
        self.timeline.pack(fill="both", expand=True)
        
        # RIGHT - Effects & Text Panels
        right_panel = CTkFrame(self, fg_color=COLORS["bg_panel"], width=250)
        right_panel.grid(row=0, column=2, sticky="nsew", padx=(2,4), pady=4)
        right_panel.grid_columnconfigure(0, weight=1)
        right_panel.grid_rowconfigure(0, weight=1)
        right_panel.grid_rowconfigure(1, weight=1)
        
        # Effects Panel (top half)
        self.effects_panel = EffectsPanel(right_panel, on_apply_effect=self._apply_effect)
        self.effects_panel.grid(row=0, column=0, sticky="nsew", pady=(0,2))
        
        # Text Editor Panel (bottom half)
        self.text_editor = TextEditorPanel(right_panel, on_add_text=self._add_text_overlay)
        self.text_editor.grid(row=1, column=0, sticky="nsew", pady=(2,0))
    
    def _load_sample_video(self):
        """Create sample video for testing"""
        # Try to find any video file
        for ext in [".mp4", ".avi", ".mov"]:
            for f in os.listdir("."):
                if f.endswith(ext):
                    self._load_video(os.path.abspath(f))
                    return
        # Create synthetic test video
        self._create_test_video()
    
    def _create_test_video(self):
        path = "/tmp/test_video.mp4"
        fourcc = cv2.VideoWriter_fourcc(*'mp4v')
        writer = cv2.VideoWriter(path, fourcc, 30, (640, 360))
        for i in range(150):  # 5 seconds
            frame = np.zeros((360, 640, 3), dtype=np.uint8)
            # Color gradient background
            frame[:, :, 0] = int(100 + 155 * (i / 150))  # Blue
            frame[:, :, 1] = int(50 + 100 * (i / 150))   # Green
            # Add frame number
            cv2.putText(frame, f"Frame {i}", (20, 40),
                       cv2.FONT_HERSHEY_SIMPLEX, 1, (255,255,255), 2)
            writer.write(frame)
        writer.release()
        self._load_video(path)
    
    def _load_video(self, path: str):
        if not os.path.exists(path): return
        
        try:
            info = self.processor.get_video_info(path)
            self.current_video = info
            self.project_panel.add_file(os.path.basename(path), path)
            
            # Load first frame to both monitors
            frame = self.processor.get_frame_at_time(path, 0)
            if frame is not None:
                self.source_monitor.set_frame(frame)
                self.program_monitor.set_frame(frame)
            
            # Update timeline
            self.timeline.set_duration(info.duration)
            self.timecode.set_duration(info.duration, info.fps)
            
        except Exception as e:
            print(f"Error loading video: {e}")
    
    def _seek(self, delta: float):
        if not self.current_video: return
        self.current_time = max(0, min(self.current_video.duration, self.current_time + delta))
        self._update_frame()
    
    def _seek_absolute(self, time: float):
        if not self.current_video: return
        self.current_time = max(0, min(self.current_video.duration, time))
        self._update_frame()
    
    def _on_timeline_seek(self, time: float):
        self.current_time = time
        self._update_frame()
    
    def _update_frame(self):
        if not self.current_video: return
        
        # Get frame from source
        frame = self.processor.get_frame_at_time(self.current_video.path, self.current_time)
        if frame is None:
            return
        
        # Apply text overlays with keyframes
        for overlay in self.text_overlays:
            frame = self.processor.apply_text_with_keyframes(frame, overlay, self.current_time)
        
        self.source_monitor.set_frame(frame)
        self.program_monitor.set_frame(frame)
        self.timeline.set_time(self.current_time)
        self.timecode.set_time(self.current_time, self.current_video.fps)
    
    def _set_in_point(self):
        """Set In point (like Premiere Pro)"""
        self.in_point = self.current_time
        self.timeline.in_point = self.in_point
        print(f"In point set: {self.in_point:.2f}s")
    
    def _set_out_point(self):
        """Set Out point (like Premiere Pro)"""
        self.out_point = self.current_time
        self.timeline.out_point = self.out_point
        print(f"Out point set: {self.out_point:.2f}s")
    
    def _add_text_overlay(self, overlay: TextOverlay):
        """Add text overlay with keyframes"""
        self.text_overlays.append(overlay)
        print(f"Added text: '{overlay.text}' at ({overlay.pos_x[0].value}, {overlay.pos_y[0].value})")
    
    def _apply_effect(self, effect_id: str):
        """Apply effect to current frame"""
        if not self.current_video:
            return
        
        frame = self.processor.get_frame_at_time(self.current_video.path, self.current_time)
        if frame is None:
            return
        
        if effect_id == "blur":
            result = cv2.GaussianBlur(frame, (15, 15), 0)
        elif effect_id == "sharpen":
            kernel = np.array([[-1,-1,-1], [-1,9,-1], [-1,-1,-1]])
            result = cv2.filter2D(frame, -1, kernel)
        elif effect_id == "remove_object":
            # Demo: remove center area
            h, w = frame.shape[:2]
            mask = self.processor.create_removal_mask(frame, w//3, h//3, w//3, h//3)
            result = self.processor.remove_object_inpaint(frame, mask)
        else:
            result = frame
        
        self.program_monitor.set_frame(result)
        print(f"Applied: {effect_id}")
        self.playing = True
        self._playback_loop()
    
    def _on_pause(self):
        self.playing = False
    
    def _playback_loop(self):
        if not self.playing or not self.current_video: return
        self._seek(1/30)  # Advance one frame at 30fps
        if self.current_time >= self.current_video.duration:
            self.playing = False
            self.transport.is_playing = False
            self.transport.play_btn.configure(text="▶")
        else:
            self.after(33, self._playback_loop)  # ~30fps

def main():
    if not CTK_AVAILABLE:
        print("Install customtkinter: pip install customtkinter")
        return 1
    
    app = PremiereStyleEditor()
    app.mainloop()
    return 0

if __name__ == "__main__":
    sys.exit(main())
