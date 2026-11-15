import re
import sys

color_map = {
    'gray-900': '#111827',
    'gray-800': '#1f2937',
    'gray-700': '#374151',
    'gray-600': '#4b5563',
    'gray-500': '#6b7280',
    'gray-400': '#9ca3af',
    'gray-300': '#d1d5db',
    'gray-200': '#e5e7eb',
    'gray-100': '#f3f4f6',
    'gray-50': '#f9fafb',
    'red-600': '#dc2626',
    'red-500': '#ef4444',
    'red-400': '#f87171',
    'green-600': '#16a34a',
    'green-500': '#22c55e',
    'green-400': '#4ade80',
    'blue-600': '#2563eb',
    'blue-500': '#3b82f6',
    'blue-400': '#60a5fa',
    'white': '#ffffff',
    'black': '#000000'
}

for file_path in sys.argv[1:]:
    with open(file_path, 'r') as f:
        content = f.read()

    for color_name, hex_code in color_map.items():
        content = re.sub(rf'text-{color_name}\b', f'text-[{hex_code}]', content)
        content = re.sub(rf'bg-{color_name}\b', f'bg-[{hex_code}]', content)
        content = re.sub(rf'border-{color_name}\b', f'border-[{hex_code}]', content)
        content = re.sub(rf'divide-{color_name}\b', f'divide-[{hex_code}]', content)

    with open(file_path, 'w') as f:
        f.write(content)
