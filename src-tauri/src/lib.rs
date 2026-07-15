use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

use chrono::{DateTime, Utc};
use serde::Serialize;
use tauri::Manager;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FileEntry {
    name: String,
    path: String,
    is_dir: bool,
    modified: Option<String>,
}

fn format_modified(time: SystemTime) -> Option<String> {
    DateTime::<Utc>::from(time).to_rfc3339().into()
}

fn ensure_parent(path: &Path) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_text_file(path: String, content: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    ensure_parent(&p)?;
    fs::write(p, content).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_bytes_file(path: String, bytes: Vec<u8>) -> Result<(), String> {
    let p = PathBuf::from(&path);
    ensure_parent(&p)?;
    fs::write(p, bytes).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_dir(path: String) -> Result<Vec<FileEntry>, String> {
    let dir = PathBuf::from(&path);
    if !dir.is_dir() {
        return Err("Path is not a directory".into());
    }

    let mut entries = Vec::new();
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let meta = entry.metadata().map_err(|e| e.to_string())?;
        let file_name = entry.file_name().to_string_lossy().to_string();
        entries.push(FileEntry {
            name: file_name,
            path: entry.path().to_string_lossy().to_string(),
            is_dir: meta.is_dir(),
            modified: meta.modified().ok().and_then(format_modified),
        });
    }
    Ok(entries)
}

#[tauri::command]
fn create_directory(path: String) -> Result<(), String> {
    fs::create_dir_all(&path).map_err(|e| e.to_string())
}

#[tauri::command]
fn rename_item(from: String, to: String) -> Result<(), String> {
    ensure_parent(Path::new(&to))?;
    fs::rename(&from, &to).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_item(path: String, recursive: bool) -> Result<(), String> {
    let p = Path::new(&path);
    if p.is_dir() {
        if recursive {
            fs::remove_dir_all(p).map_err(|e| e.to_string())
        } else {
            fs::remove_dir(p).map_err(|e| e.to_string())
        }
    } else {
        fs::remove_file(p).map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn path_exists(path: String) -> Result<bool, String> {
    Ok(Path::new(&path).exists())
}

#[tauri::command]
fn allow_asset_directory(app: tauri::AppHandle, path: String) -> Result<(), String> {
    app.asset_protocol_scope()
        .allow_directory(path, true)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn join_path(parts: Vec<String>) -> Result<String, String> {
    let mut buf = PathBuf::new();
    for part in parts {
        buf.push(part);
    }
    Ok(buf.to_string_lossy().to_string())
}

#[tauri::command]
fn reveal_in_explorer(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .args(["/select,", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .args(["-R", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        if Path::new(&path).is_file() {
            if let Some(parent) = Path::new(&path).parent() {
                std::process::Command::new("xdg-open")
                    .arg(parent)
                    .spawn()
                    .map_err(|e| e.to_string())?;
            }
        } else {
            std::process::Command::new("xdg-open")
                .arg(&path)
                .spawn()
                .map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

fn unique_filename(dir: &Path, base: &str, ext: &str) -> PathBuf {
    let mut candidate = dir.join(format!("{base}{ext}"));
    let mut n = 1;
    while candidate.exists() {
        candidate = dir.join(format!("{base}-{n}{ext}"));
        n += 1;
    }
    candidate
}

#[tauri::command]
fn copy_image_to_assets(
    notes_root: String,
    note_path: String,
    source_path: String,
) -> Result<String, String> {
    let assets_dir = PathBuf::from(&notes_root).join(".assets");
    fs::create_dir_all(&assets_dir).map_err(|e| e.to_string())?;

    let source = PathBuf::from(&source_path);
    let ext = source.extension().and_then(|e| e.to_str()).unwrap_or("png");
    let stem = source
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("image");

    let dest = unique_filename(&assets_dir, stem, &format!(".{ext}"));
    fs::copy(&source, &dest).map_err(|e| e.to_string())?;

    let rel = Path::new(".assets")
        .join(dest.file_name().unwrap())
        .to_string_lossy()
        .replace('\\', "/");

    let _ = note_path;
    Ok(rel)
}

#[tauri::command]
fn save_clipboard_image(notes_root: String, note_path: String) -> Result<Option<String>, String> {
    use arboard::Clipboard;

    let mut clipboard = Clipboard::new().map_err(|e| e.to_string())?;
    let image = match clipboard.get_image() {
        Ok(img) => img,
        Err(_) => return Ok(None),
    };

    let assets_dir = PathBuf::from(&notes_root).join(".assets");
    fs::create_dir_all(&assets_dir).map_err(|e| e.to_string())?;

    let dest = unique_filename(&assets_dir, "pasted", ".png");
    let png = encode_png(&image)?;
    fs::write(&dest, png).map_err(|e| e.to_string())?;

    let rel = Path::new(".assets")
        .join(dest.file_name().unwrap())
        .to_string_lossy()
        .replace('\\', "/");

    let _ = note_path;
    Ok(Some(rel))
}

fn encode_png(image: &arboard::ImageData) -> Result<Vec<u8>, String> {
    use std::io::Cursor;

    let mut buffer = Cursor::new(Vec::new());
    let mut encoder = png::Encoder::new(&mut buffer, image.width as u32, image.height as u32);
    encoder.set_color(png::ColorType::Rgba);
    encoder.set_depth(png::BitDepth::Eight);
    let mut writer = encoder.write_header().map_err(|e| e.to_string())?;
    writer
        .write_image_data(&image.bytes)
        .map_err(|e| e.to_string())?;
    drop(writer);
    Ok(buffer.into_inner())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ImportResult {
    files: u32,
    folders: u32,
}

#[tauri::command]
fn import_path(
    source_path: String,
    dest_dir: String,
    is_dir: bool,
) -> Result<ImportResult, String> {
    let source = PathBuf::from(&source_path);
    let dest = PathBuf::from(&dest_dir);

    if is_dir {
        let folder_name = source
            .file_name()
            .ok_or("Invalid source folder")?
            .to_string_lossy()
            .to_string();
        let target = dest.join(&folder_name);
        copy_dir_recursive(&source, &target)?;
        let counts = count_tree(&target)?;
        Ok(ImportResult {
            files: counts.0,
            folders: counts.1,
        })
    } else {
        ensure_parent(&dest.join(source.file_name().unwrap()))?;
        let target = dest.join(source.file_name().unwrap());
        fs::copy(&source, &target).map_err(|e| e.to_string())?;
        Ok(ImportResult {
            files: 1,
            folders: 0,
        })
    }
}

fn copy_dir_recursive(from: &Path, to: &Path) -> Result<(), String> {
    fs::create_dir_all(to).map_err(|e| e.to_string())?;
    for entry in fs::read_dir(from).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let target = to.join(entry.file_name());
        if entry.path().is_dir() {
            copy_dir_recursive(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), &target).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

fn count_tree(path: &Path) -> Result<(u32, u32), String> {
    let mut files = 0u32;
    let mut folders = 0u32;
    if path.is_dir() {
        folders += 1;
        for entry in fs::read_dir(path).map_err(|e| e.to_string())? {
            let entry = entry.map_err(|e| e.to_string())?;
            if entry.path().is_dir() {
                let sub = count_tree(&entry.path())?;
                files += sub.0;
                folders += sub.1;
            } else if entry
                .path()
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("md") || e.eq_ignore_ascii_case("mdx"))
                .unwrap_or(false)
            {
                files += 1;
            }
        }
    }
    Ok((files, folders))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            read_text_file,
            write_text_file,
            write_bytes_file,
            list_dir,
            create_directory,
            rename_item,
            delete_item,
            path_exists,
            allow_asset_directory,
            join_path,
            reveal_in_explorer,
            copy_image_to_assets,
            save_clipboard_image,
            import_path,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
