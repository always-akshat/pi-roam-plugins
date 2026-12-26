function Silhouette({ kind }: { kind: string }) {
	switch (kind) {
		case "fox":
			return (
				<>
					<path
						fill="#e89b66"
						stroke="#ad6546"
						d="M7 30C5 19 7 7 11 7Q15 6 24 17Q32 15 40 17C48 8 51 6 54 7Q60 10 57 30L61 39C61 49 42 58 32 58S3 49 3 39Z"
					/>
					<path fill="#a85e49" d="M11 25L12 13L20 20ZM53 25L52 13L44 20Z" />
					<path fill="#fff1d9" d="M4 39Q15 33 32 44Q49 33 60 39C60 48 41 57 32 57S4 48 4 39" />
				</>
			);
		case "cat":
			return (
				<>
					<path
						fill="#c2bdd7"
						stroke="#827994"
						d="M7 29Q6 10 10 9Q14 7 24 16Q32 14 40 16Q51 7 54 9Q58 10 57 29C68 49 52 58 32 58S-4 49 7 29Z"
					/>
					<path fill="#edb5b1" d="M11 24L12 14L20 20ZM53 24L52 14L44 20Z" />
					<path stroke="#948aa9" strokeWidth="4" d="M27 17L28 22M37 17L36 22" />
					<path stroke="#695f77" d="M10 39L3 38M10 44L4 46M54 39L61 38M54 44L60 46" />
				</>
			);
		case "bunny":
			return (
				<>
					<path
						fill="#fff1e6"
						stroke="#bd9187"
						d="M15 25C3 -2 26 -8 28 21H36C39 -8 61 0 49 25C69 41 58 59 32 59S-5 41 15 25Z"
					/>
					<path fill="#f1b5ad" d="M18 23C10 3 22 3 23 22ZM46 23C54 3 42 3 41 22Z" />
				</>
			);
		case "bear":
			return (
				<g stroke="#996b54" fill="#d5a57c">
					<circle cx="15" cy="20" r="11" />
					<circle cx="49" cy="20" r="11" />
					<circle cx="15" cy="20" r="5" fill="#996b54" />
					<circle cx="49" cy="20" r="5" fill="#996b54" />
					<path d="M5 39C5 24 17 15 32 15S59 24 59 39Q59 58 32 58T5 39Z" />
					<ellipse cx="32" cy="43" rx="11" ry="9" fill="#ffdfb9" stroke="none" />
				</g>
			);
		default:
			return (
				<>
					<path
						fill="#a3dfc3"
						stroke="#518f7b"
						d="M3 43C3 32 13 15 31 15C50 15 59 29 61 42C63 55 49 59 32 59S3 56 3 43Z"
					/>
					<path fill="#79c2aa" d="M5 48Q14 55 33 54Q53 54 60 44Q60 58 32 58Q9 58 5 48" />
					<path fill="#86bd75" stroke="#497e59" d="M31 16C31 6 40 2 49 4C48 13 41 18 31 16Z" />
					<path fill="none" stroke="#497e59" d="M31 17Q34 12 40 10M31 17Q30 11 25 9" />
					<path stroke="#daf7dc" strokeWidth="4" d="M15 29Q17 26 21 24" />
				</>
			);
	}
}

export function Avatar({ kind, size = 32 }: { kind: string; size?: number }) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 64 64"
			fill="#43383b"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<Silhouette kind={kind} />
			<g transform={kind === "bunny" ? "translate(0 3)" : undefined}>
				<ellipse cx="21" cy="36" rx="2.6" ry="3.3" />
				<ellipse cx="43" cy="36" rx="2.6" ry="3.3" />
				<ellipse fill="#f09491" cx="15" cy="42" rx="4.4" ry="2.8" />
				<ellipse fill="#f09491" cx="49" cy="42" rx="4.4" ry="2.8" />
				{kind === "bear" || kind === "fox" ? (
					<path d="M28 40C28 37 36 37 36 40Q32 47 28 40" />
				) : kind === "cat" || kind === "bunny" ? (
					<path fill="none" stroke="#43383b" d="M27 42Q30 46 32 41Q34 46 37 42" />
				) : (
					<path fill="none" stroke="#43383b" strokeWidth="2.5" d="M28 41Q32 46 36 41" />
				)}
			</g>
		</svg>
	);
}
