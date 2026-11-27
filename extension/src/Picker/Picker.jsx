import styles from './Picker.module.css'
import PropTypes from 'prop-types'

function Picker({ options, name, evenSpacing = false, value, onChange }) {
  return (
    <div className={evenSpacing ? styles.pickerEqual : styles.picker}>
      {options.map(option => (
        <label key={option.value} className={styles.pickerLabel}>
          <input
            type="radio"
            name={name}
            className={styles.pickerInput}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

Picker.propTypes = {
  options: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
  })).isRequired,
  name: PropTypes.string.isRequired,
  evenSpacing: PropTypes.bool,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
}

export default Picker
